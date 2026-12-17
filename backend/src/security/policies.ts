import { networkKey } from './client-ip';

export const budgets = {
  'auth.global': [6000, 60],
  'login.network': [120, 900],
  'login.bridge': [900, 900],
  'login.account': [20, 900],
  'login.pair': [5, 900],
  'signup.ip': [5, 3600],
  'signup.subnet': [60, 3600],
  'signup.global': [300, 3600],
  'verification.cooldown': [1, 60],
  'verification.account': [3, 900],
  'verification.hour': [8, 3600],
  'verification.ip': [45, 900],
  'verification.global': [600, 3600],
  'otp.ip': [60, 900],
  'otp.account': [15, 900],
  'otp.code': [5, 600],
  'recovery.account': [3, 3600],
  'recovery.ip': [30, 3600],
  'recovery.global': [300, 3600],
  'reset.token': [5, 900],
  'reset.ip': [40, 900],
  'auth.bridge': [600, 60],
  'auth.discovery': [300, 60],
  'auth.session.ip': [3000, 60],
  'auth.session.global': [12000, 60],
  'auth.session.token': [60, 60],
  'read.burst': [40, 10],
  'read.sustained': [300, 60],
  'public.ip': [120, 60],
  'public.global': [12000, 60],
  'write.user': [60, 60],
  'estimate.user': [18, 60],
  'video.user': [10, 60],
  'ai.user': [6, 60],
  'export.user': [12, 60],
  'upload.user': [18, 60],
  'publish.user': [12, 60],
  'expensive.global': [600, 60],
  'invite.user': [6, 3600],
  'invite.recipient': [3, 86400],
  'mail.daily': [0, 86400],
} as const;

export type Budget = keyof typeof budgets;
export type Charge = readonly [Budget, string];
export type Limits = Record<Budget, readonly [number, number]>;
export type Risk = 'critical' | 'read';

const loginRoutes = new Set([
  '/auth/login',
  '/auth/sso/login',
  '/auth/admin/login',
]);
const sessionRoutes = new Set(['/auth/sso/session', '/auth/admin/session']);
const webhooks = new Set(['/billing/paddle/webhook', '/billing/webhook']);
const accountRoutes = new Set([
  '/auth/login',
  '/auth/sso/login',
  '/auth/admin/login',
  '/auth/signup',
  '/auth/verify-otp',
  '/auth/resend-otp',
  '/auth/forgot-password',
]);

export function emailIdentity(value: unknown) {
  if (typeof value !== 'string' || value.length > 320) return;
  const email = value.trim().toLowerCase();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return email;
}

export function authEmail(route: string, body: Record<string, unknown>) {
  return accountRoutes.has(route) ? emailIdentity(body.email) : undefined;
}

function contextToken(value: unknown) {
  return typeof value === 'string' && /^[a-zA-Z0-9_-]{32,128}$/.test(value)
    ? value
    : undefined;
}

export function classify(method: string, route: string) {
  if (route === '/health' || method === 'OPTIONS' || webhooks.has(route))
    return 'exempt';
  if (route.startsWith('/auth/')) return 'auth';
  if (
    route.startsWith('/youtube/') &&
    /\/(connect|callback|categories)$/.test(route)
  )
    return 'publish.user';
  if (route === '/billing/customer-portal') return 'estimate.user';
  if (method === 'GET' || method === 'HEAD') return 'read';
  if (
    route === '/users/me/avatar' ||
    /\/(?:assets\/(?:upload|complete)|thumbnails\/presigned)$/.test(route)
  )
    return 'upload.user';
  if (route.startsWith('/youtube/') || route.includes('/publications/'))
    return 'publish.user';
  if (
    route.startsWith('/ai-editor/') ||
    route.includes('/ai-edit/') ||
    route.startsWith('/admin/ai/') ||
    /\/ai\/(?:propose|estimate)$/.test(route)
  )
    return 'ai.user';
  if (/(?:^|\/)(?:estimate|render-estimate)$/.test(route))
    return 'estimate.user';
  if (/(?:^|\/)(?:export|exports|renders|download)(?:\/|$)/.test(route))
    return 'export.user';
  if (
    /^\/(?:jobs|projects|long-clips|studio\/from-clip)(?:\/|$)/.test(route) &&
    !/\/cancel$/.test(route) &&
    method === 'POST'
  )
    return 'video.user';
  if (route.startsWith('/billing/')) return 'estimate.user';
  if (
    /^\/users\/(?:me\/)?referrals(?:\/invite)?$/.test(route) &&
    method === 'POST'
  )
    return 'invite.user';
  return 'write.user';
}

export function requestPolicy(
  method: string,
  route: string,
  ip: string | undefined,
  user: string | undefined,
  body: Record<string, unknown>,
): { charges: Charge[]; risk: Risk; expensive?: boolean } {
  const network = networkKey(ip);
  const category = classify(method, route);
  if (category === 'exempt') return { charges: [], risk: 'read' };
  if (category === 'read')
    return {
      charges: user
        ? [
            ['read.burst', user],
            ['read.sustained', user],
          ]
        : [
            ['public.global', '*'],
            ['public.ip', network],
          ],
      risk: 'read',
    };
  if (category !== 'auth') {
    const expensive = category !== 'write.user';
    const charges: Charge[] = [[category, user ?? network]];
    if (expensive) charges.unshift(['expensive.global', '*']);
    const recipient = category === 'invite.user' && emailIdentity(body.email);
    if (recipient) charges.push(['invite.recipient', recipient]);
    return {
      charges,
      risk: /\/cancel$/.test(route) ? 'read' : 'critical',
      expensive,
    };
  }
  const account = authEmail(route, body);
  const charges: Charge[] = [['auth.global', '*']];
  if (loginRoutes.has(route)) {
    charges.push([
      route === '/auth/sso/login' ? 'login.bridge' : 'login.network',
      network,
    ]);
    if (account)
      charges.push(
        ['login.account', account],
        ['login.pair', JSON.stringify([network, account])],
      );
  } else if (route === '/auth/signup' || route === '/auth/resend-otp') {
    if (route === '/auth/signup')
      charges.push(
        ['signup.global', '*'],
        ['signup.ip', network],
        ['signup.subnet', networkKey(ip, true)],
      );
    charges.push(['verification.global', '*'], ['verification.ip', network]);
    if (account)
      charges.push(
        ['verification.cooldown', account],
        ['verification.account', account],
        ['verification.hour', account],
      );
  } else if (route === '/auth/verify-otp') {
    charges.push(['otp.ip', network]);
    if (account) charges.push(['otp.account', account]);
  } else if (route === '/auth/forgot-password') {
    charges.push(['recovery.global', '*'], ['recovery.ip', network]);
    if (account) charges.push(['recovery.account', account]);
  } else if (
    route === '/auth/reset-password' ||
    route === '/auth/validate-reset-token'
  ) {
    charges.push(['reset.ip', network]);
    const token = contextToken(body.token);
    if (token) charges.push(['reset.token', token]);
  } else if (sessionRoutes.has(route)) {
    // Session refreshes often originate from one identity-server egress IP.
    charges.length = 0;
    charges.push(['auth.session.global', '*'], ['auth.session.ip', network]);
    const token = contextToken(body.sessionToken);
    if (token) charges.push(['auth.session.token', token]);
  } else if (route === '/auth/providers') {
    return { charges: [['auth.discovery', network]], risk: 'read' };
  } else {
    charges.push(['auth.bridge', network]);
  }
  return { charges, risk: 'critical' };
}

export function securityEvent(route: string, status: number) {
  if (status === 429) return 'security.rate_limit.exceeded';
  if (
    loginRoutes.has(route) ||
    route === '/auth/google' ||
    route === '/auth/facebook'
  )
    return status < 400 ? 'auth.login.succeeded' : 'auth.login.failed';
  if (route === '/auth/signup') return 'auth.signup.requested';
  if (route === '/auth/forgot-password') return 'auth.password_reset.requested';
  if (route === '/auth/verify-otp')
    return status < 400
      ? 'auth.verification.succeeded'
      : 'auth.verification.failed';
  if (route === '/auth/resend-otp') return 'auth.verification.requested';
  if (route === '/auth/reset-password')
    return status < 400
      ? 'auth.password_reset.succeeded'
      : 'auth.password_reset.failed';
  return 'http.request';
}
