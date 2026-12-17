import { createHmac } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { budgets, type Budget, type Limits } from './policies';
import { trustedProxy } from './client-ip';

export function securityDigest(secret: string, purpose: string, input: string) {
  const key = secret ? Buffer.from(secret, 'hex') : 'blynta-development-only';
  return createHmac('sha256', key)
    .update(purpose)
    .update('\0')
    .update(input)
    .digest('hex');
}

export function loadSecurityConfig(config: ConfigService) {
  function value(key: string, fallback = '') {
    return String(config.get(key) ?? fallback);
  }
  function fail(key: string): never {
    throw new Error(`Invalid or missing configuration: ${key}`);
  }
  function choice<T extends string>(
    key: string,
    options: readonly T[],
    fallback: T,
  ): T {
    const result = value(key, fallback);
    if (!options.includes(result as T)) fail(key);
    return result as T;
  }
  const secret = value('SECURITY_HMAC_SECRET');
  if (
    (secret || value('NODE_ENV') === 'production') &&
    (!/^[a-f0-9]{64}$/i.test(secret) || new Set(secret.toLowerCase()).size < 8)
  )
    fail('SECURITY_HMAC_SECRET');
  const namespace = value('SECURITY_REDIS_NAMESPACE', 'blynta-security-v1');
  if (!/^[a-zA-Z0-9_-]{1,64}$/.test(namespace))
    fail('SECURITY_REDIS_NAMESPACE');
  const sample = value('SECURITY_SUCCESS_LOG_SAMPLE', '0.1');
  if (!/^(?:0(?:\.\d+)?|1(?:\.0+)?)$/.test(sample))
    fail('SECURITY_SUCCESS_LOG_SAMPLE');
  const limits: Limits = { ...budgets };
  try {
    const overrides: unknown = JSON.parse(value('SECURITY_LIMITS_JSON', '{}'));
    if (!overrides || typeof overrides !== 'object' || Array.isArray(overrides))
      fail('SECURITY_LIMITS_JSON');
    for (const [name, pair] of Object.entries(overrides)) {
      if (
        !Object.hasOwn(budgets, name) ||
        !Array.isArray(pair) ||
        pair.length !== 2 ||
        !pair.every(Number.isSafeInteger) ||
        pair[0] < (name === 'mail.daily' ? 0 : 1) ||
        pair[0] > 1_000_000 ||
        pair[1] < 1 ||
        pair[1] > 172_800
      )
        fail('SECURITY_LIMITS_JSON');
      limits[name as Budget] = [pair[0], pair[1]];
    }
  } catch {
    fail('SECURITY_LIMITS_JSON');
  }
  const proxy = trustedProxy(value('SECURITY_TRUSTED_PROXIES'));
  const trustRequestId =
    choice('SECURITY_TRUST_PROXY_REQUEST_ID', ['true', 'false'], 'false') ===
    'true';
  return {
    namespace,
    limits,
    proxy,
    trustRequestId,
    readFailure: choice('SECURITY_READ_FAILURE', ['allow', 'deny'], 'allow'),
    expensiveMode: choice(
      'SECURITY_EXPENSIVE_MODE',
      ['enforce', 'observe'],
      'enforce',
    ),
    successSample: Number(sample),
    digest: (purpose: string, input: string) =>
      securityDigest(secret, purpose, input),
  };
}
