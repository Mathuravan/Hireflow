# Deployment plan (not executed)

Nothing here has been deployed. It is a plan for one staging environment first, then production. No provider, price or
free-tier claim is made: choose a host, then check its current terms and pricing yourself.

## 1. What must exist
| Part | Needs |
|---|---|
| Web (Next.js, Docker image from `frontend/Dockerfile`) | HTTPS, a public URL |
| API (NestJS, Docker image from `backend/Dockerfile`) | HTTPS, a public URL, outbound access to the database |
| Database | Managed PostgreSQL 16 (or a volume-backed container with backups you verify) |
| Not needed yet | Redis, a queue worker, object storage. They arrive with resume upload and notifications. |

## 2. Two rules that decide whether login works
1. **Web and API must share one registrable domain**, for example `app.example.com` and `api.example.com`. The login cookie is
   `SameSite=Lax`, so a browser will not send it from a page on one site to an API on a different site. Hosting the web on one
   provider's shared domain and the API on another's will make login silently fail.
2. **HTTPS everywhere.** With `NODE_ENV=production` the cookie is marked `Secure` and is dropped over plain HTTP.

## 3. Environment variables
| Variable | Used by | Production value |
|---|---|---|
| `NODE_ENV` | API | `production` |
| `DATABASE_URL` | API, migrations | managed database URL (with SSL parameters the host requires) |
| `JWT_SECRET` | API | 32+ random characters, unique per environment. Generate: `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"` |
| `JWT_EXPIRES_IN` | API | `7d` (or shorter) |
| `WEB_ORIGIN` | API (CORS allow-list) | the exact web origin, e.g. `https://app.example.com`, no trailing slash. Comma-separate several. |
| `PORT` | API | `4000` unless the host dictates otherwise |
| `NEXT_PUBLIC_API_URL` | Web, **build time** | `https://api.example.com`. It is baked into the web image; changing it needs a rebuild. |
| `SEED_PASSWORD` | seed only | **do not set; do not run the seed in production** |

Keep real values in the host's secret store, never in Git. Rotate `JWT_SECRET` if it is ever exposed (all users are logged out).

## 4. Required before going live (not yet applied)
1. **Trust the reverse proxy.** Behind a load balancer every request appears to come from the proxy's address, so the rate limiter
   would count all users together. In `backend/src/main.ts`:
   ```ts
   import { NestExpressApplication } from '@nestjs/platform-express';
   // ...
   const app = await NestFactory.create<NestExpressApplication>(AppModule);
   app.set('trust proxy', 1); // exactly one proxy in front of the API
   ```
   Set the number to match your real setup, then check that two different clients get separate limits.
2. Review `npm audit` output (CI now reports it) and fix high findings that affect runtime dependencies. Do not use `--force` blindly.
3. A green GitHub Actions run on `main`.
4. `scripts\api-e2e.ps1` passing against **staging**: `-Api https://api-staging.example.com -Web https://app-staging.example.com`
   (it needs a demo or staging platform admin; set `HF_DEMO_PASSWORD`).
5. A backup taken and a restore drill passed (`scripts\backup-db.ps1`, then `scripts\restore-check.ps1`).

## 5. First deployment
1. Create the database and note `DATABASE_URL`.
2. Build and publish both images with a version tag (for example the Git commit id), not `latest`.
3. Run migrations once, before starting the new API: `npx prisma migrate deploy` (from the API image, with `DATABASE_URL`).
4. Start the API, then the web.
5. Create the first platform administrator without the seed: register a normal account in the site, then run the grant script once
   in the API container: `npm run grant-platform-admin -- you@yourcompany.com` (it needs `ts-node`; if the production image omits dev
   dependencies, run it from a trusted machine with `DATABASE_URL` pointing at the database).
6. In the site: Platform, Organizations, create the first organization with an existing user as its admin.

## 6. Health checks
- Liveness: `GET /health` returns 200.
- Readiness: `GET /health/ready` returns 200 only when the database answers.

## 7. Every later release
1. Backup (`scripts\backup-db.ps1`) and confirm the file is not tiny.
2. Deploy the new API image, then run `prisma migrate deploy`. Write migrations so the previous API version still works with the new schema
   (add columns and tables first; remove old ones in a later release).
3. Deploy the web image.
4. Smoke test: health endpoints, log in as each role, `scripts\api-e2e.ps1` against the environment.

## 8. Rollback
- **Code:** redeploy the previous image tag (this is why images are tagged with a version).
- **Database:** only if data is damaged. Restore into a scratch database first (`scripts\restore-check.ps1`), inspect, then plan the live restore
  deliberately: stop the API, restore, start the previous API. A live restore overwrites newer data. Never run it casually.

## 9. Backups
- Daily automated backup plus one before every release; keep at least 7 daily and 4 weekly copies somewhere other than the database host.
- A restore drill (`scripts\restore-check.ps1`) after setting this up and monthly afterwards.
- Backups contain personal data and password hashes: encrypt at rest and restrict who can read them.

## 10. Costs
Not estimated here on purpose. Price: two small container services (web, API), one managed PostgreSQL instance, backup storage, a domain
and TLS certificates, and monitoring. Add the numbers once a host is chosen.

## 11. Known limits to accept or fix first
No resume storage, no email sending (no password reset, no invitations), no monitoring or alerting, rate-limit counters are in memory
(per API instance, so they multiply if you run several instances; a shared store is needed then).
