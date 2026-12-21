# Release 1.0 hardening

## Settings
| Setting | Where | Effect | Default |
|---|---|---|---|
| `ALLOW_PRODUCTION_SEED=true` | seed | Lets `prisma/seed.ts` run when `NODE_ENV=production`. Exactly `true` is required. | blocked in production |
| `SEED_PASSWORD` | seed | Password for the demo accounts. **Required in production** (12+ characters, not the public demo password). Optional in development and test. | demo password outside production |
| `TRUST_PROXY_HOPS=<1 to 10>` | API | Express trusts that many reverse proxies, so the rate limiter and logs see the real client address | off |
| `ENABLE_HSTS=true` | API | Adds `Strict-Transport-Security` | off |

Always on: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`,
`Permissions-Policy: camera=(), microphone=(), geolocation=()` on every API response (including errors) and every web page; `X-Powered-By` removed from both.

## Choosing TRUST_PROXY_HOPS
Count the reverse proxies between the internet and the API, for example one load balancer = 1. Express reads the client address from the
`X-Forwarded-For` header, counting that many entries from the right. If the number is **larger** than the real number of proxies, a client can send its own
`X-Forwarded-For` value and pretend to be any address, which defeats rate limiting. If it is **smaller**, every user looks like the proxy. So: leave it unset
when the API is exposed directly (local development), and set it to exactly the number your host documents. Never use `true` or `*`; this setting accepts only a number.
Verify after deployment that two different clients get separate rate-limit counters.

## HSTS
Only enable it when the site is served over working HTTPS, preferably at the HTTPS-terminating proxy. Browsers remember the rule (this configuration uses about 6 months),
and `includeSubDomains` applies it to every subdomain of the host, so any subdomain that cannot serve HTTPS will become unreachable. The web app does not set HSTS itself.

## Content-Security-Policy (deferred)
Not added yet. Next.js inlines scripts, so a strict policy needs nonces and browser testing. Plan: ship `Content-Security-Policy-Report-Only` first, fix what it reports, then enforce.

## Seed rules
- Production is refused unless `ALLOW_PRODUCTION_SEED=true`. Even then, `SEED_PASSWORD` must be set to a strong, non-default value.
- Both checks run before hashing and before any database call. `scripts/../backend/test/seed.spec.ts` proves this with a fake database client.
- The seed only upserts with an empty `update`, so it never overwrites an existing user, organization or membership, and creates the demo jobs only when the job table is empty.
- Never run the seed against a production database as part of a normal deployment.

## Verification log (fill in with real output; leave NOT RUN when not run)
| Check | Command | Result | Date |
|---|---|---|---|
| Backend typecheck | `cd backend; npm run typecheck` | NOT RUN | |
| Backend tests | `cd backend; npm test` | NOT RUN | |
| Frontend typecheck and build | `cd frontend; npm run typecheck; npm run build` | NOT RUN | |
| Containers rebuilt from current source | `docker compose up --build -d api web` | NOT RUN | |
| Live headers (API and web, success and error responses) | `scripts\check-headers.ps1` | NOT RUN | |
| Login, authorization, tenant isolation over HTTP | `scripts\api-e2e.ps1` (needs `HF_DEMO_PASSWORD`) | NOT RUN | |
| Aggregate local checks | `scripts\verify.ps1` | NOT RUN | |

## Still required before production
HTTPS and a real host; correct `TRUST_PROXY_HOPS`; production `JWT_SECRET`, `WEB_ORIGIN`, `NEXT_PUBLIC_API_URL`; Content-Security-Policy plan; backup and restore drill;
`npm audit` review; first green CI run; shared rate-limit store if more than one API instance runs.
