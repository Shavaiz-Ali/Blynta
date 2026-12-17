import { NestFactory } from '@nestjs/core';
import { Logger, HttpStatus } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ZodValidationPipe } from 'nestjs-zod';
import { AppModule } from './app.module';
import { ResponseInterceptor } from './common/interceptors/response.interceptor';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { ProcessRegistryService } from './common/services/process-registry.service';
import * as dns from 'dns';
import * as express from 'express';
import { RequestSecurity } from './security/request-security';
import { SecurityLimiter } from './security/limiter';
dns.setDefaultResultOrder('ipv4first');

async function bootstrap() {
  const logger = new Logger('Bootstrap');

  // We disable Nest's automatic body parser globally because we need the
  // Stripe webhook endpoint to receive the ORIGINAL raw request body for
  // signature verification (Stripe's HMAC check fails if JSON parser has
  // already re-serialized the body). We instead apply body parsers
  // selectively ourselves on the underlying Express app.
  const app = await NestFactory.create(AppModule, {
    bodyParser: false,
    rawBody: true,
  });
  app.enableShutdownHooks();
  const runtimeConfig = app.get(ConfigService);

  const processRegistry = app.get(ProcessRegistryService);

  const shutdown = async (signal: string) => {
    logger.log(`Received ${signal}, shutting down gracefully...`);
    await processRegistry.killAll();
    await app.close();
    process.exit(0);
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  const adapter = app.getHttpAdapter();
  const instance = adapter.getInstance();
  instance.set('trust proxy', app.get(SecurityLimiter).config.proxy);
  instance.use(app.get(RequestSecurity).middleware);

  // 1) For the Paddle webhook — parse body as RAW Buffer, and let
  // Nest's rawBody flag + @nestjs/platform-express attach `req.rawBody`.
  instance.use(
    '/billing/paddle/webhook',
    express.raw({ type: 'application/json' }),
  );
  instance.use('/billing/webhook', express.raw({ type: 'application/json' }));

  // 2) For EVERYTHING ELSE — standard JSON body parser (the default Nest
  // behavior we disabled above).
  instance.use(
    '/',
    (
      req: express.Request,
      res: express.Response,
      next: express.NextFunction,
    ) => {
      if (
        req.path.startsWith('/billing/paddle/webhook') ||
        req.path.startsWith('/billing/webhook')
      ) {
        return next();
      }
      return express.json({
        limit:
          req.path.startsWith('/ai-editor/') ||
          req.path.startsWith('/admin/ai/') ||
          /^\/clips\/[^/]+\/ai-edit\//.test(req.path)
            ? '1mb'
            : '10mb',
      })(req, res, next);
    },
  );
  instance.use(
    (req: express.Request, res: express.Response, next: express.NextFunction) =>
      express.urlencoded({
        extended: true,
        limit:
          req.path.startsWith('/ai-editor/') ||
          req.path.startsWith('/admin/ai/') ||
          /^\/clips\/[^/]+\/ai-edit\//.test(req.path)
            ? '1mb'
            : '10mb',
      })(req, res, next),
  );

  const allowedOrigins = (
    runtimeConfig.get<string>('ALLOWED_ORIGINS')?.split(',') ?? []
  )
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (
    allowedOrigins.some((origin) => {
      const url = new URL(origin);
      return (
        origin === '*' ||
        url.origin !== origin ||
        (url.protocol !== 'https:' &&
          !(
            runtimeConfig.get<string>('NODE_ENV') !== 'production' &&
            url.protocol === 'http:' &&
            ['localhost', '127.0.0.1'].includes(url.hostname)
          ))
      );
    })
  ) {
    throw new Error('ALLOWED_ORIGINS must contain exact origins');
  }

  app.enableCors({
    origin: allowedOrigins,
    credentials: true,
    methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Accept', 'Authorization'],
    exposedHeaders: [
      'Content-Length',
      'Content-Type',
      'X-Request-ID',
      'Retry-After',
      'RateLimit-Limit',
      'RateLimit-Remaining',
      'RateLimit-Reset',
    ],
    preflightContinue: false,
    optionsSuccessStatus: HttpStatus.NO_CONTENT,
  });

  app.useGlobalFilters(new AllExceptionsFilter());

  app.useGlobalPipes(new ZodValidationPipe());

  app.useGlobalInterceptors(new ResponseInterceptor());

  const port = runtimeConfig.getOrThrow<number>('PORT');
  await app.listen(port);
}
bootstrap();
