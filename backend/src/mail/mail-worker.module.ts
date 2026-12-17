import { redisConnection } from '../redis/redis-connection';
import { validateEnvironment } from '../common/configuration';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { BullModule, getQueueToken } from '@nestjs/bullmq';
import type { Queue } from 'bullmq';
import type Redis from 'ioredis';
import { SecurityLimiter } from '../security/limiter';
import { MailProcessor } from './mail.processor';
import { MailService } from './mail.service';
import { MAIL_QUEUE } from './mail.constants';
import { CommonModule } from '../common/common.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: (env) => validateEnvironment(env, false),
    }),
    CommonModule,
    BullModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: async (configService: ConfigService) => ({
        connection: redisConnection(configService),
      }),
      inject: [ConfigService],
    }),
    BullModule.registerQueue({ name: MAIL_QUEUE }),
  ],
  providers: [
    MailProcessor,
    MailService,
    {
      provide: SecurityLimiter,
      inject: [getQueueToken(MAIL_QUEUE), ConfigService],
      // BullMQ wraps its configured ioredis connection and forwards native
      // commands to the same connection.
      useFactory: async (queue: Queue, config: ConfigService) =>
        new SecurityLimiter((await queue.client) as unknown as Redis, config),
    },
  ],
})
export class MailWorkerModule {}
