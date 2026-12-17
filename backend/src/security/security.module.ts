import { Global, Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { RedisModule } from '../redis/redis.module';
import { SecurityLimiter } from './limiter';
import { RequestSecurity } from './request-security';

@Global()
@Module({
  imports: [RedisModule],
  providers: [SecurityLimiter],
  exports: [SecurityLimiter],
})
export class SecurityStoreModule {}

@Module({
  imports: [SecurityStoreModule],
  providers: [
    RequestSecurity,
    { provide: APP_INTERCEPTOR, useExisting: RequestSecurity },
  ],
  exports: [RequestSecurity],
})
export class SecurityHttpModule {}
