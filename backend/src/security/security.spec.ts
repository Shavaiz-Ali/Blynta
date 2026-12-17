import {
  Controller,
  Get,
  INestApplication,
  Logger,
  Post,
  Req,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import type { Request } from 'express';
import type { Server } from 'node:http';
import { randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import Redis from 'ioredis';
import request from 'supertest';
import { AllExceptionsFilter } from '../common/filters/all-exceptions.filter';
import { normalizeIp, networkKey, trustedProxy } from './client-ip';
import { SecurityLimiter } from './limiter';
import { requestPolicy } from './policies';
import { RequestSecurity } from './request-security';

@Controller()
class ProbeController {
  @Post('auth/login') login() {
    return { ok: true };
  }
  @Post('auth/signup') signup() {
    return { ok: true };
  }
  @Post('auth/resend-otp') resend() {
    return { ok: true };
  }
  @Post('auth/forgot-password') forgot() {
    return { ok: true };
  }
  @Post('auth/facebook') oauth() {
    return { ok: true };
  }
  @Get('health') health() {
    return { ok: true };
  }
  @Get('notifications') read(@Req() req: Request) {
    return { ok: !!req.user };
  }
  @Post('projects') create() {
    return { ok: true };
  }
}

const server = (app: INestApplication) => app.getHttpServer() as Server;
async function api(limiter: SecurityLimiter) {
  const module = await Test.createTestingModule({
    controllers: [ProbeController],
  }).compile();
  const app = module.createNestApplication({ logger: false });
  const security = new RequestSecurity(limiter);
  const adapter = app.getHttpAdapter().getInstance();
  adapter.set('trust proxy', limiter.config.proxy);
  adapter.use(security.middleware);
  // The test harness supplies authenticated users. The real API uses Passport.
  app.use((req: Request, _res: unknown, next: () => void) => {
    const id = req.get('test-user');
    if (id) req.user = { userId: id } as Express.User;
    next();
  });
  app.useGlobalInterceptors(security);
  app.useGlobalFilters(new AllExceptionsFilter());
  await app.init();
  return app;
}

describe('Security policy boundaries', () => {
  it('normalizes address families and aggregates IPv6 privacy addresses', () => {
    expect(normalizeIp('::FFFF:192.0.2.42')).toBe('192.0.2.42');
    expect(normalizeIp('0:0:0:0:0:ffff:c000:22a')).toBe('192.0.2.42');
    expect(normalizeIp('fe80::2%eth0')).toBeUndefined();
    expect(normalizeIp('192.0.2.1:3000')).toBeUndefined();
    expect(networkKey(normalizeIp('2001:0DB8:ABCD:34::f'))).toBe(
      '2001:db8:abcd:34::/64',
    );
    expect(networkKey(normalizeIp('2001:db8:abcd:ff:1::2'), true)).toBe(
      '2001:db8:abcd:0::/56',
    );
    expect(networkKey()).toBe('unknown');
    const trust = trustedProxy('127.0.0.1/32,2001:db8:10::/48');
    expect(trust('::ffff:127.0.0.1')).toBe(true);
    expect(trust('127.0.0.2')).toBe(false);
    expect(trust('2001:db8:10::31')).toBe(true);
    expect(() => trustedProxy('0.0.0.0/0')).toThrow();
  });

  it.each([
    ['POST', '/projects/estimate', 'estimate.user'],
    ['POST', '/projects', 'video.user'],
    ['POST', '/long-clips/:jobId/exports', 'export.user'],
    ['POST', '/studio/projects/:id/ai/propose', 'ai.user'],
    ['POST', '/clips/:clipId/ai-edit/propose', 'ai.user'],
    ['POST', '/studio/projects/:id/assets/upload', 'upload.user'],
    [
      'POST',
      '/jobs/:jobId/clips/:clipId/publications/youtube/schedule',
      'publish.user',
    ],
    ['POST', '/users/me/referrals', 'invite.user'],
    ['POST', '/jobs/:id/cancel', 'write.user'],
  ])('protects %s %s under the appropriate budget', (method, path, policy) => {
    expect(
      requestPolicy(method, path, '192.0.2.1', 'user', {}).charges,
    ).toContainEqual([policy, 'user']);
  });

  it('fails critical requests closed while health and authenticated reads still work', async () => {
    const redis = {
      evalsha: jest.fn().mockRejectedValue(new Error('offline')),
    } as unknown as Redis;
    const app = await api(new SecurityLimiter(redis, new ConfigService()));
    try {
      await request(server(app)).get('/health').expect(200);
      await request(server(app))
        .get('/notifications')
        .set('test-user', 'one')
        .expect(200);
      const denied = await request(server(app))
        .post('/projects')
        .set('test-user', 'one')
        .expect(503);
      expect(denied.headers['retry-after']).toBe('3');
      expect(denied.body.error).toMatchObject({
        code: 'SECURITY_TEMPORARILY_UNAVAILABLE',
        retryAfter: 3,
      });
      await request(server(app))
        .post('/auth/forgot-password')
        .send({ email: 'test@example.test' })
        .expect(503);
      expect(redis.evalsha).toHaveBeenCalledTimes(1);
    } finally {
      await app.close();
    }
  });
});

const redisPort = Number(process.env.SECURITY_TEST_REDIS_PORT);
const integration = redisPort ? describe : describe.skip;
integration('Security with two NestJS replicas on real Redis', () => {
  let primary: INestApplication;
  let secondary: INestApplication;
  let direct: INestApplication;
  let clients: Redis[];
  let limiter: SecurityLimiter;
  const forwarded = 'x-forwarded-for';
  const email = 'account@example.test';
  const trustedId = 'aaaaaaaa-1111-4222-8333-bbbbbbbbbbbb';
  let log: jest.SpyInstance;

  beforeAll(async () => {
    log = jest.spyOn(Logger.prototype, 'log');
    clients = [new Redis(redisPort), new Redis(redisPort)];
    await Promise.all(clients.map((client) => client.ping()));
    const common = {
      SECURITY_REDIS_NAMESPACE: 'security-test-' + randomUUID(),
      SECURITY_SUCCESS_LOG_SAMPLE: '1',
      SECURITY_LIMITS_JSON: JSON.stringify({
        'signup.ip': [2, 30],
        'login.pair': [2, 30],
        'login.account': [3, 30],
        'verification.cooldown': [1, 1],
        'read.burst': [2, 30],
        'video.user': [2, 30],
      }),
    };
    const conf = new ConfigService({
      ...common,
      SECURITY_TRUSTED_PROXIES: '127.0.0.1/32',
      SECURITY_TRUST_PROXY_REQUEST_ID: 'true',
    });
    limiter = new SecurityLimiter(clients[0], conf);
    primary = await api(limiter);
    secondary = await api(new SecurityLimiter(clients[1], conf));
    direct = await api(
      new SecurityLimiter(
        clients[1],
        new ConfigService({
          ...common,
          SECURITY_REDIS_NAMESPACE: common.SECURITY_REDIS_NAMESPACE + '-direct',
        }),
      ),
    );
  });
  afterAll(async () => {
    await Promise.all([primary?.close(), secondary?.close(), direct?.close()]);
    clients?.forEach((client) => client.disconnect());
    log?.mockRestore();
  });

  it('rejects spoofed direct IPs and untrusted request IDs', async () => {
    const responses = await Promise.all(
      ['192.0.2.1', '192.0.2.2', '192.0.2.3'].map((ip, i) =>
        request(server(direct))
          .post('/auth/signup')
          .set(forwarded, ip)
          .set('x-request-id', trustedId)
          .send({ email: `spoof${i}@example.test` }),
      ),
    );
    expect(responses.map(({ status }) => status).sort()).toEqual([
      201, 201, 429,
    ]);
    expect(
      responses.every(
        (response) => response.headers['x-request-id'] !== trustedId,
      ),
    ).toBe(true);
  });

  it('shares atomic IP limits across replicas even when every email differs', async () => {
    const started = performance.now();
    const responses = await Promise.all(
      Array.from({ length: 24 }, (_, i) =>
        request(server(i % 2 ? primary : secondary))
          .post('/auth/signup')
          .set(forwarded, `203.0.113.${i + 1}, 198.51.100.9`)
          .send({ email: `recipient${i}@example.test` }),
      ),
    );
    expect(responses.filter(({ status }) => status === 201)).toHaveLength(2);
    const denied = responses.filter(({ status }) => status === 429);
    expect(denied).toHaveLength(22);
    expect(denied[0].body.error).toMatchObject({
      code: 'RATE_LIMIT_EXCEEDED',
      requestId: denied[0].headers['x-request-id'],
      retryAfter: Number(denied[0].headers['retry-after']),
    });
    process.stdout.write(
      `Security HTTP load sample: 24 concurrent requests in ${Math.round(performance.now() - started)} ms\n`,
    );
  });

  it('limits distributed account targeting while allowing separate accounts on a shared IP', async () => {
    for (const ip of ['198.51.100.21', '198.51.100.22', '198.51.100.23'])
      await request(server(primary))
        .post('/auth/login')
        .set(forwarded, ip)
        .send({ email })
        .expect(201);
    await request(server(secondary))
      .post('/auth/login')
      .set(forwarded, '198.51.100.24')
      .send({ email: email.toUpperCase() })
      .expect(429);
    for (let i = 0; i < 5; i++)
      await request(server(primary))
        .post('/auth/login')
        .set(forwarded, '198.51.100.24')
        .send({ email: `other${i}@example.test` })
        .expect(201);
  });

  it('enforces the redis cooldown and independently limits guesses per issued code', async () => {
    const send = () =>
      request(server(primary))
        .post('/auth/resend-otp')
        .set(forwarded, '192.0.2.18')
        .send({ email });
    await send().expect(201);
    const denied = await send().expect(429);
    expect(denied.headers['retry-after']).toBe('1');
    await new Promise((resolve) => setTimeout(resolve, 1100));
    await send().expect(201);
    const attempts = await Promise.all(
      Array.from({ length: 15 }, () =>
        limiter.consume([['otp.code', 'issued-artifact']]),
      ),
    );
    expect(attempts.filter((attempt) => attempt?.allowed)).toHaveLength(5);
    expect(
      await limiter.consume([['otp.code', 'replacement-artifact']]),
    ).toMatchObject({ allowed: true });
  });

  it('keeps limits per authenticated user and accepts trusted request IDs and OAuth bodies', async () => {
    for (let i = 0; i < 2; i++)
      await request(server(primary))
        .get('/notifications')
        .set('test-user', 'reader-a')
        .expect(200);
    await request(server(secondary))
      .get('/notifications')
      .set('test-user', 'reader-a')
      .expect(429);
    await request(server(primary))
      .get('/notifications')
      .set('test-user', 'reader-b')
      .expect(200);
    for (let i = 0; i < 2; i++)
      await request(server(primary))
        .post('/projects')
        .set('test-user', 'creator-a')
        .expect(201);
    await request(server(secondary))
      .post('/projects')
      .set('test-user', 'creator-a')
      .expect(429);
    await request(server(primary))
      .post('/projects')
      .set('test-user', 'creator-b')
      .expect(201);
    await request(server(primary))
      .post('/auth/facebook?secret=private-query')
      .set(forwarded, '192.0.2.10')
      .set('user-agent', 'private-agent@example.test')
      .set('x-request-id', trustedId)
      .set('authorization', 'Bearer private-access-token')
      .set('cookie', 'session=private-cookie')
      .send({
        email: 'private-recipient@example.test',
        password: 'private-password',
        otp: '000123',
        token: 'private-token',
      })
      .expect('X-Request-ID', trustedId)
      .expect(201);
    const logged = JSON.stringify(log.mock.calls);
    expect(logged).toContain(trustedId);
    for (const secret of [
      'private-query',
      'private-agent',
      'private-access',
      'private-cookie',
      'private-recipient',
      'private-password',
      '000123',
      'private-token',
    ])
      expect(logged).not.toContain(secret);
  });

  it('benchmarks one Redis admission round trip without storing plaintext keys', async () => {
    const times: number[] = [];
    for (let i = 0; i < 100; i++) {
      const start = performance.now();
      await limiter.consume([
        ['read.sustained', 'private-benchmark@example.test'],
        ['public.ip', '192.0.2.123'],
      ]);
      times.push(performance.now() - start);
    }
    times.sort((a, b) => a - b);
    const key = limiter.key('read.sustained', 'private-benchmark@example.test');
    expect(key).not.toContain('private-benchmark');
    expect(await clients[0].pttl(key)).toBeGreaterThan(0);
    process.stdout.write(
      `Security Redis loopback admission: p50 ${times[49].toFixed(2)} ms, p95 ${times[94].toFixed(2)} ms over 100 calls\n`,
    );
  });

  it('claims one delivery across replicas without charging duplicate jobs to the daily cap', async () => {
    const config = new ConfigService({
      SECURITY_REDIS_NAMESPACE: 'mail-test-' + randomUUID(),
      SECURITY_LIMITS_JSON: JSON.stringify({ 'mail.daily': [2, 60] }),
    });
    const workers = clients.map(
      (client) => new SecurityLimiter(client, config),
    );
    const decisions = await Promise.all(
      Array.from({ length: 12 }, (_, i) => workers[i % 2].admitMail('job-1')),
    );
    expect(
      decisions.filter((decision) => decision === 'accepted'),
    ).toHaveLength(1);
    await expect(workers[0].admitMail('job-2')).resolves.toBe('accepted');
    await expect(workers[1].admitMail('job-3')).resolves.toBe('limited');
  });
});
