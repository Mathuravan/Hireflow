# HireFlow: multi-tenant recruitment & applicant tracking

Replaces spreadsheet and inbox hiring with auditable, permission-aware workflows.
Stack: Next.js 14 (React, TypeScript, Tailwind) · NestJS 10 · PostgreSQL 16 · Prisma 5 · Docker Compose · GitHub Actions.

> **Verification status (read this first).** This code was written without network access, so
> `npm install`, `prisma migrate`, the tests, the builds and the Docker images have **not been run**.
> Nothing here is claimed as passing. Follow "Verify it yourself" and paste real output into
> `docs/VERIFICATION.md` as you go.

## Quick start (local, no Docker for the apps)
```bash
cp .env.example .env                      # edit secrets
docker compose up -d db                   # PostgreSQL only
cd backend && npm install
export $(grep -v '^#' ../.env | xargs)    # load env into this shell
npx prisma migrate dev --name init        # creates the first migration + applies it
npm run seed
npm run start:dev                         # API on :4000, Swagger on /docs
# new terminal
cd frontend && npm install && npm run dev # web on :3000
```
Full stack in containers: `docker compose up --build` (the API container runs `prisma migrate deploy`;
generate and commit the initial migration first with the `migrate dev` step above).

Demo logins (seed, password `DemoPassw0rd!` unless `SEED_PASSWORD` set):
`candidate@demo.test`, `recruiter@acme.test`, `admin@acme.test`, `recruiter@globex.test`.

## Verify it yourself
```bash
cd backend
npm run typecheck            # expect: no output, exit 0
npm test                     # expect: 4 test suites passed (security, stage-machine, auth) – counts may vary
cd ../frontend
npm run typecheck && npm run build
```
Manual smoke test (API running, seeded):
```bash
curl -s localhost:4000/health                         # {"status":"ok"}
curl -s localhost:4000/health/ready                   # {"status":"ready"}
curl -s "localhost:4000/jobs?pageSize=2"              # published jobs only
curl -i -c jar -H 'Content-Type: application/json' -d '{"email":"candidate@demo.test","password":"DemoPassw0rd!"}' localhost:4000/auth/login
ORG=$(curl -s -b jar localhost:4000/auth/me)          # candidate has memberships: []
# Candidate must get 403:
curl -i -b jar -H 'Content-Type: application/json' -d '{"title":"x y z","description":"0123456789","location":"zz"}' localhost:4000/orgs/11111111-1111-4111-8111-111111111111/jobs
```

### Prove the security tests are real (fail before, pass after)
1. In `backend/src/applications/applications.service.ts` change `job: { organizationId: m.organizationId }` in `changeStage` to use the request `orgId`
   or remove the scope. Run `npm test`: `Scenario 2` must **fail**.
2. Restore the line, run again: must pass. Record both outputs in `docs/VERIFICATION.md`.

## Layout
| Path | Purpose |
|---|---|
| `backend/prisma/schema.prisma` | Source of truth for tables, constraints, indexes |
| `backend/src/common/org-access.service.ts` | The single tenant-authorization choke point |
| `backend/src/applications/` | Apply, candidate view, org view, stage state machine |
| `backend/test/` | Unit tests: security, stage machine, auth |
| `frontend/components/JobBoard.tsx` | Public board: filters, pagination, apply |
| `frontend/app/recruiter/page.tsx` | Vacancies, metrics, applicant pipeline |
| `docs/` | requirements, architecture (ER, permissions, API, ADRs), limitations, interview Q&A |

See `docs/ARCHITECTURE.md`, `docs/requirements.md`, `docs/LIMITATIONS.md`, `docs/INTERVIEW.md`.
