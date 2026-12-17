import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { DomainException } from '../common/exceptions/domain.exception';
import { normalizeIp } from './client-ip';
import { SecurityLimiter } from './limiter';
import { authEmail, requestPolicy, securityEvent } from './policies';

type RequestTrace = {
  id: string;
  route: string;
  ip?: string;
  account?: string;
  userId?: string;
  policy?: string;
  wouldLimit?: boolean;
  degraded?: boolean;
  expensive?: boolean;
};
const traceContext = new AsyncLocalStorage<RequestTrace>();
export const requestTrace = () => traceContext.getStore();
const idPattern = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;

export function routeTemplate(request: Request) {
  const route: unknown = request.route?.path;
  return typeof route === 'string' &&
    /^\/[a-zA-Z0-9/_:.{}*?-]{0,240}$/.test(route)
    ? route
    : '/unmatched';
}

function userIdentity(req: Request) {
  const user = req.user as { userId?: unknown; id?: unknown } | undefined;
  const id = user?.userId ?? user?.id;
  return typeof id === 'string' && id.length <= 128 ? id : undefined;
}

function userAgent(value?: string) {
  if (!value) return;
  // Record common client families only. Arbitrary agent strings can contain
  // private identifiers, URL parameters, or credentials.
  const name =
    /\b(Edg|Chrome|Firefox|Safari|Blynta|okhttp|CFNetwork|axios|node|curl)\//i.exec(
      value.slice(0, 256),
    )?.[1];
  return name?.toLowerCase() ?? 'other';
}

export class SecurityThrottle extends DomainException {
  constructor(
    status: 429 | 503,
    readonly retryAfter: number,
  ) {
    super(
      status === 429
        ? 'Too many requests. Please try again later.'
        : 'This action is temporarily unavailable. Please try again.',
      status,
      status === 429
        ? 'RATE_LIMIT_EXCEEDED'
        : 'SECURITY_TEMPORARILY_UNAVAILABLE',
    );
  }
}

@Injectable()
export class RequestSecurity implements NestInterceptor {
  private readonly logger = new Logger(RequestSecurity.name);

  constructor(private readonly limiter: SecurityLimiter) {}

  readonly middleware = (req: Request, res: Response, next: NextFunction) => {
    const peer = normalizeIp(req.socket.remoteAddress);
    const trusted = this.limiter.config.proxy(peer);
    const forwarded = trusted ? normalizeIp(req.ip) : undefined;
    const suppliedId = req.get('x-request-id');
    const trace: RequestTrace = {
      id:
        trusted &&
        this.limiter.config.trustRequestId &&
        suppliedId &&
        idPattern.test(suppliedId)
          ? suppliedId
          : randomUUID(),
      route: '/unmatched',
      ip: forwarded ?? peer,
    };
    const start = process.hrtime.bigint();
    res.setHeader('X-Request-ID', trace.id);
    const finish = (aborted: boolean) => {
      const route =
        trace.route === '/unmatched' ? routeTemplate(req) : trace.route;
      const status = aborted ? 499 : res.statusCode;
      const event = securityEvent(route, status);
      if (
        status < 400 &&
        event === 'http.request' &&
        !trace.degraded &&
        !trace.wouldLimit &&
        Math.random() >= this.limiter.config.successSample
      )
        return;
      const user = userIdentity(req) ?? trace.userId;
      const method = /^(GET|HEAD|PUT|PATCH|POST|DELETE|OPTIONS)$/.test(
        req.method,
      )
        ? req.method
        : 'OTHER';
      this.logger.log(
        JSON.stringify({
          event,
          requestId: trace.id,
          timestamp: new Date().toISOString(),
          method,
          route,
          status,
          durationMs: Number(process.hrtime.bigint() - start) / 1e6,
          clientIp: trace.ip,
          userAgent: userAgent(req.get('user-agent')),
          userKey: user && this.limiter.config.digest('log.user', user),
          accountKey: trace.account,
          policy: trace.policy,
          outcome: status >= 400 ? 'denied' : 'allowed',
          wouldLimit: trace.wouldLimit,
          degraded: trace.degraded,
          expensive: trace.expensive,
          sampleRate:
            status < 400 &&
            event === 'http.request' &&
            !trace.degraded &&
            !trace.wouldLimit
              ? this.limiter.config.successSample
              : 1,
        }),
      );
    };
    res.once('finish', () => finish(false));
    res.once('close', () => {
      if (!res.writableFinished) finish(true);
    });
    traceContext.run(trace, next);
  };

  async intercept(context: ExecutionContext, next: CallHandler) {
    if (context.getType() !== 'http') return next.handle();
    const http = context.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();
    const trace = requestTrace();
    const route = routeTemplate(req);
    const body: Record<string, unknown> =
      req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)
        ? req.body
        : {};
    const policy = requestPolicy(
      req.method,
      route,
      trace?.ip ?? normalizeIp(req.socket.remoteAddress),
      userIdentity(req),
      body,
    );
    if (trace) {
      trace.route = route;
      trace.expensive = policy.expensive;
      const account = authEmail(route, body);
      if (account)
        trace.account = this.limiter.config.digest('log.account', account);
    }
    let decision: Awaited<ReturnType<SecurityLimiter['consume']>>;
    try {
      decision = await this.limiter.consume(policy.charges);
    } catch {
      if (trace) trace.degraded = true;
      if (policy.risk === 'read' && this.limiter.config.readFailure === 'allow')
        return next.handle();
      throw new SecurityThrottle(503, 3);
    }
    if (decision && !decision.allowed) {
      if (trace) trace.policy = decision.policy;
      if (policy.expensive && this.limiter.config.expensiveMode === 'observe') {
        if (trace) trace.wouldLimit = true;
      } else {
        throw new SecurityThrottle(429, decision.reset);
      }
    }
    // Quota details for account, token and mail policies remain private.
    if (decision?.allowed && policy.risk === 'read' && userIdentity(req)) {
      res.setHeader(
        'RateLimit-Limit',
        this.limiter.config.limits[decision.policy][0],
      );
      res.setHeader('RateLimit-Remaining', decision.remaining);
      res.setHeader('RateLimit-Reset', decision.reset);
    }
    return next.handle();
  }
}
