# Production request security

Express normalizes the client address and assigns a request ID before parsing the body. A global Nest interceptor enforces route policies after authentication guards and before controller work. It replaces the four previous ad hoc guards. Passport, OAuth bridge authorization, signed webhooks, credit reservations, job idempotency, and worker concurrency retain their existing responsibilities.

The API reuses its ioredis client. An atomic Lua script checks all applicable budgets before incrementing them and setting their expirations. Denials allocate no new identity keys. HMACs protect identities in keys, and aggregate limits constrain allocation across rotating identities. A warm request uses one EVALSHA round trip. Fixed windows begin with the first accepted request and may allow bursts around expiry. The ten-second and one-minute authenticated read budgets limit that effect. Use the same namespace and HMAC secret across replicas and one authoritative Redis primary. [Redis Lua atomicity](https://redis.io/docs/latest/develop/programmability/eval-intro/)

The API uses its existing error envelope. A 429 carries error.code RATE_LIMIT_EXCEEDED, error.retryAfter, and error.requestId, with Retry-After and X-Request-ID headers. Authenticated reads also get limit, remaining, and reset headers. The shared web and mobile client exposes the retry seconds and request ID on ApiError.

## Policy defaults

IPv4 budgets use the full client address and IPv6 uses a /64. Signup also uses a broader IPv4 /24 or IPv6 /56. Budgets that apply to one request are enforced together. Override individual defaults through SECURITY_LIMITS_JSON using a map of policy names to [requests, windowSeconds].

| Routes or actions | Budget and default |
| --- | --- |
| Auth mutations | auth.global 6,000/min across routes. Discovery and refresh use separate budgets. |
| Credential login and admin login | login.pair 5/15 min per account/IP, login.account 20/15 min per account, login.network 120/15 min per network. |
| SSO credential login | Shared pair and account budgets. login.bridge 900/15 min per identity server egress. |
| Signup | signup.ip 5/hour, signup.subnet 60/hour, signup.global 300/hour. Also charges verification budgets. |
| Signup verification and resend OTP | verification.cooldown 1/min, verification.account 3/15 min and verification.hour 8/hour per address, verification.ip 45/15 min and verification.global 600/hour. |
| OTP verification | otp.ip 60/15 min, otp.account 15/15 min, otp.code 5 comparisons per issued artifact. Successful verification consumes the code. |
| Forgot password | recovery.account 3/hour, recovery.ip 30/hour, recovery.global 300/hour. |
| Validate and submit password reset | reset.token 5/15 min shared across both routes, reset.ip 40/15 min. |
| Provider discovery | auth.discovery 300/min per network. |
| SSO and admin session refresh | auth.session.ip 3,000/min, auth.session.token 60/min, auth.session.global 12,000/min. |
| Google/Facebook bridge and remaining SSO exchanges | auth.bridge 600/min per network. Existing bridge checks still apply. |
| Authenticated reads and routine writes | read.burst 40/10 sec and read.sustained 300/min per user. write.user 60/min per user. Public reads use public.ip 120/min and public.global 12,000/min. |
| Projects, Jobs, Long Clips creation/retry and Studio from-clip | video.user 10/min. Cancellation uses the routine write budget. |
| Project, clip, long-clip, job, Studio render, billing estimates and checkout/portal | estimate.user 18/min. AI-specific estimates use the AI budget. |
| AI plan, preview, provider and agent mutations | ai.user 6/min. |
| Clip export, render approval, credit-consuming downloads and export retries | export.user 12/min. |
| Studio upload initialization and completion, avatar and YouTube thumbnail uploads | upload.user 18/min. |
| YouTube authorization, callback, categories, publishing, scheduling and retries | publish.user 12/min. The public callback uses the network budget and still verifies OAuth state. |
| Referral invite aliases | invite.user 6/hour per sender and invite.recipient 3/day per recipient. |
| Expensive operations and referral invites | expensive.global 600/min across these categories. |
| Mail worker | Optional mail.daily cap across provider attempts. Default 0 leaves the optional provider-account cap off. |
| Infrastructure | Health, CORS preflight and signed billing webhooks are exempt. |

Successful login leaves independent counters in place. Quotas expire. A blocked paid request can be replayed with the same business operation ID after the reported delay. The limiter never authorizes or creates a paid operation.

## Trusted ingress

The checked-in PM2 setup runs the API on port 5001. Earlier repository diagnostics identified Nginx at the public origin and an EC2/PM2 deployment. They did not verify the current live forwarding chain. Cloudflare R2 configuration concerns storage. The API ignores CF-Connecting-IP. Verify the active Nginx listener, upstream addresses and origin restrictions before configuring trust.

For a single public Nginx proxy terminating TLS on the API host, restrict port 5001 to the controlled path. If the verified upstream peers are both loopback addresses, configure SECURITY_TRUSTED_PROXIES as 127.0.0.1/32,::1/128. In the API upstream location, overwrite forwarding headers.

    proxy_set_header X-Forwarded-For $remote_addr;
    proxy_set_header X-Forwarded-Host $host;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Request-ID "";

For a verified multi-hop chain, the public-facing hop overwrites incoming forwarding headers and subsequent trusted hops append the observed peer. Configure exact CIDRs and restrict origin access to that chain. Express walks from the socket to the first untrusted address. Empty trust uses the socket address. Malformed input falls back to the socket. Leave SECURITY_TRUST_PROXY_REQUEST_ID off unless the trusted proxy overwrites public request IDs with validated UUIDs. [Express proxy guidance](https://expressjs.com/guide/behind-proxies/)

## Authentication and mail

- Credential login uses common failure responses and a dummy bcrypt comparison for accounts without a password. Native verification requirements remain visible after valid credentials. Signup returns a uniform result for duplicate registrations. The existing id field is an opaque registration reference. Current clients continue verification by email.
- Signup and resend share an atomic Redis cooldown. Per-code Redis admission limits bcrypt work. Mongo consumes the matching, unexpired artifact and verifies the account in the same conditional update. A new code receives a separate attempt budget.
- Recovery and resend use neutral response text. Backend processing time can still differ for eligible and ineligible addresses. The network and aggregate limits constrain repeated probing.
- Reset links still contain 64 hex characters and expire after one hour. The server looks up an indexed keyed digest and consumes the token with a Mongo compare-and-set. Existing bcrypt reset links will require reissuance after rollout. If production disables automatic indexes, run db.users.createIndex({ passwordResetToken: 1 }, { sparse: true }) before switching traffic. Keep the HMAC secret stable during the rollout. Rotation also invalidates outstanding reset links and starts new quota keys.
- The worker enforces BullMQ global concurrency, discards expired jobs, and claims each job ID before sending. A provider failure after the claim can leave acceptance uncertain. The worker records the outcome and suppresses another send of the same job. Provider acceptance establishes that Gmail or the configured provider accepted the request, with mailbox delivery outside the system's visibility. Failed OTP/reset jobs are removed. Other newly failed jobs retain at most one day or 1,000 entries. Existing queued jobs retain their original retention options. Protect Redis and its backups because pending jobs contain the data needed to render mail.
- Gmail SMTP remains the configured provider where selected. Set mail.daily below the verified account quota and monitor cap rejections. A dedicated transactional mail provider is a separate rollout decision. [BullMQ global concurrency](https://docs.bullmq.io/guide/queues/global-concurrency)

## Logs, alerts and retention

API and mail workers write structured JSON messages to the existing PM2 stdout pipeline. Request events include method, normalized template, status, duration, request ID, client IP, a coarse agent family, the policy when denied, and keyed account/user identifiers when available. Auth and error events are retained at full sampling. Ordinary successful traffic defaults to 10 percent and includes its sampling rate. The log records omit request bodies and query strings, raw agent strings, auth headers, cookies, credentials, reset links, and raw provider errors.

Ship these events to a private application log group and limit reads to on-call and security roles. For a CloudWatch deployment, create a dedicated group such as /blynta/security and apply a 30-day default with aws logs put-retention-policy --log-group-name /blynta/security --retention-in-days 30. Set shorter retention where required. Configure PM2 local permissions and rotation, and remove query strings from ingress access logs. The collector owns retention policy. The application adds no per-request database writes.

Count by event, route, status family, policy, and outcome. Weight sampled successes by the reciprocal of sampleRate. Alert on increases in failed logins, OTP requests and sends, reset requests and sends, provider delivery failures, Redis limiter failures, and expensive-operation denials. For multi-recipient signals, query distinct keyed accounts per client IP over a short window inside the restricted log system. Keep IPs, user IDs, account keys and request IDs out of metric dimensions.

## Configuration and rollout

Use backend/.env.example for the Redis endpoint, optional Redis authentication and TLS, shared security namespace and HMAC secret, trusted CIDRs, request ID trust, JSON budgets, read outage mode, expensive-operation mode, log sample rate, and mail concurrency. The API limits Redis command time to one second and opens a short local circuit after failures. Authentication, mail admission and expensive operations fail closed. Ordinary authenticated reads default to graceful limiter degradation while their own authentication and database checks still run.

1. Verify the PM2 process, active proxy topology, Redis access restrictions, eviction policy and memory headroom. Deploy the reset index before switching traffic. Set one secret and namespace for the API replicas and mail workers. Keep Redis off public ingress.
2. Configure private log shipping, retention and monitoring. Deploy a canary with SECURITY_EXPENSIVE_MODE=observe if additional expensive-route calibration is needed. Auth and email limits enforce immediately.
3. Verify client-IP and request-ID behavior through the deployed proxy. Exercise signup, credential login, verification, resend, password recovery and configured provider OAuth using controlled accounts. Watch rate rejections and SMTP outcomes.
4. Verify estimates, creating and approving work, same-ID retries, upload, publishing and cancellation. Set the expensive policies to enforce. Compare request/Redis latency and errors with baseline, then tune using observed workloads.

Local integration uses two Nest instances with a real Redis server on loopback. Set SECURITY_TEST_REDIS_PORT and run the backend security specs. The production proxy chain, SMTP delivery, production storage use and production latency require separate deployment verification.

In the local Redis 7 verification, two Nest instances accepted 2 and denied 22 simultaneous signup requests under a test-budget limit of 2 per IP. The 24-request batch completed in 175 ms. Across 100 loopback admissions, the limiter measured 1.69 ms at p50 and 2.41 ms at p95.
