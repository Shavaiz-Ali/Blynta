import { createHash } from 'node:crypto';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type Redis from 'ioredis';
import { REDIS_CLIENT } from '../redis/redis.module';
import { loadSecurityConfig } from './security-config';
import type { Charge } from './policies';

// Check all budgets before allocating any new identity keys. The longest
// blocking TTL is the first instant at which every exhausted budget can pass.
export const CONSUME = `
local blocked, wait = 0, 0
for i, key in ipairs(KEYS) do
  local count = tonumber(redis.call('GET', key) or '0')
  if count >= tonumber(ARGV[2*i-1]) then
    local ttl = redis.call('PTTL', key)
    if ttl < 0 then
      ttl = tonumber(ARGV[2*i]) * 1000
      redis.call('PEXPIRE', key, ttl)
    end
    if blocked == 0 or ttl > wait then blocked, wait = i, ttl end
  end
end
if blocked > 0 then return {blocked, wait, 0} end
local tightest, remaining, reset, ratio = 1, 0, 0, 2
for i, key in ipairs(KEYS) do
  local count = redis.call('INCR', key)
  if count == 1 or redis.call('PTTL', key) < 0 then
    redis.call('EXPIRE', key, ARGV[2*i])
  end
  local limit = tonumber(ARGV[2*i-1])
  local left = limit - count
  if left / limit < ratio then
    tightest, remaining, reset, ratio = i, left, redis.call('PTTL', key), left / limit
  end
end
return {-tightest, reset, remaining}
`;
const sha = createHash('sha1').update(CONSUME).digest('hex');
const mailAdmission = `
if redis.call('EXISTS', KEYS[1]) == 1 then return 0 end
local cap = tonumber(ARGV[1])
if cap > 0 then
  local current = tonumber(redis.call('GET', KEYS[2]) or '0')
  if current >= cap then return -1 end
  if redis.call('INCR', KEYS[2]) == 1 then redis.call('EXPIRE', KEYS[2], ARGV[2]) end
end
redis.call('SET', KEYS[1], 1, 'EX', 172800)
return 1
`;
const mailSha = createHash('sha1').update(mailAdmission).digest('hex');

@Injectable()
export class SecurityLimiter {
  readonly config: ReturnType<typeof loadSecurityConfig>;
  private readonly logger = new Logger(SecurityLimiter.name);
  private unavailableUntil = 0;

  constructor(
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    config: ConfigService,
  ) {
    this.config = loadSecurityConfig(config);
  }

  key(purpose: string, identity: string) {
    return `{${this.config.namespace}}:${purpose}:${this.config.digest(purpose, identity)}`;
  }

  async consume(charges: Charge[]) {
    const rules = charges.filter(([name]) => this.config.limits[name][0] > 0);
    if (!rules.length) return;
    if (this.unavailableUntil > Date.now())
      throw new Error('Security store unavailable');
    const keys = rules.map(([name, identity]) => this.key(name, identity));
    const args = rules.flatMap(([name]) => [...this.config.limits[name]]);
    try {
      const result = (await this.run(sha, CONSUME, keys, args)) as [
        number,
        number,
        number,
      ];
      const [index, ttl, remaining] = result;
      const policy = rules[Math.abs(index) - 1][0];
      return {
        allowed: index < 0,
        policy,
        remaining,
        reset: Math.max(1, Math.ceil(ttl / 1000)),
      };
    } catch {
      if (this.unavailableUntil <= Date.now())
        this.logger.warn(
          JSON.stringify({ event: 'security.redis.unavailable' }),
        );
      this.unavailableUntil = Date.now() + 3000;
      throw new Error('Security store unavailable');
    }
  }

  async admitMail(jobId: string) {
    const result = await this.run(
      mailSha,
      mailAdmission,
      [this.key('mail.claim', jobId), this.key('mail.daily', '*')],
      this.config.limits['mail.daily'],
    );
    return result === 1 ? 'accepted' : result === 0 ? 'duplicate' : 'limited';
  }

  private async run(
    scriptSha: string,
    script: string,
    keys: string[],
    args: readonly number[],
  ) {
    try {
      return await this.redis.evalsha(scriptSha, keys.length, ...keys, ...args);
    } catch (error) {
      if (error instanceof Error && error.message.startsWith('NOSCRIPT'))
        return this.redis.eval(script, keys.length, ...keys, ...args);
      throw error;
    }
  }
}
