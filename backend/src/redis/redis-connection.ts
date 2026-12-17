import type { ConfigService } from '@nestjs/config';
import type { RedisOptions } from 'ioredis';

export function redisConnection(config: ConfigService): RedisOptions {
  return {
    host: config.get<string>('REDIS_HOST', 'localhost'),
    port: config.get<number>('REDIS_PORT', 6379),
    username: config.get<string>('REDIS_USERNAME') || undefined,
    password: config.get<string>('REDIS_PASSWORD') || undefined,
    tls: String(config.get('REDIS_TLS')) === 'true' ? {} : undefined,
  };
}
