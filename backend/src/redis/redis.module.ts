import {
  Global,
  Inject,
  Injectable,
  Logger,
  Module,
  OnApplicationShutdown,
} from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { redisConnection } from './redis-connection';

export const REDIS_CLIENT = 'REDIS_CLIENT';

@Injectable()
class RedisLifecycle implements OnApplicationShutdown {
  constructor(@Inject(REDIS_CLIENT) private readonly redis: Redis) {}
  onApplicationShutdown() {
    this.redis.disconnect();
  }
}

@Global()
@Module({
  imports: [ConfigModule],
  providers: [
    {
      provide: REDIS_CLIENT,
      useFactory: (configService: ConfigService) => {
        const client = new Redis({
          ...redisConnection(configService),
          enableOfflineQueue: false,
          connectTimeout: 2000,
          commandTimeout: 1000,
          maxRetriesPerRequest: 0,
          autoResendUnfulfilledCommands: false,
        });
        const logger = new Logger('RedisConnection');
        let warned = false;
        client.on('ready', () => {
          warned = false;
        });
        client.on('error', () => {
          if (!warned) logger.warn('Redis connection unavailable');
          warned = true;
        });
        return client;
      },
      inject: [ConfigService],
    },
    RedisLifecycle,
  ],
  exports: [REDIS_CLIENT],
})
export class RedisModule {}
