# Architecture

Modular monolith: one NestJS API, one Next.js web app, one PostgreSQL. No microservices (ADR-1).

## ER diagram
```mermaid
erDiagram
  USER ||--o{ MEMBERSHIP : has
  ORGANIZATION ||--o{ MEMBERSHIP : has
  ORGANIZATION ||--o{ JOB : owns
  JOB ||--o{ APPLICATION : receives
  USER ||--o{ APPLICATION : submits
  APPLICATION ||--o{ APPLICATION_STAGE_HISTORY : records
  USER ||--o{ APPLICATION_STAGE_HISTORY : "acts in"
  ORGANIZATION ||--o{ AUDIT_EVENT : scopes
  USER ||--o{ AUDIT_EVENT : performs
  USER { uuid id PK string email UK string passwordHash int tokenVersion }
  ORGANIZATION { uuid id PK string slug UK string name }
  MEMBERSHIP { uuid id PK uuid userId FK uuid organizationId FK enum role }
  JOB { uuid id PK uuid organizationId FK string title enum status }
  APPLICATION { uuid id PK uuid jobId FK uuid candidateId FK enum stage int version }
  APPLICATION_STAGE_HISTORY { uuid id PK uuid applicationId FK uuid actorId FK enum fromStage enum toStage }
```
Constraints: `UNIQUE(userId, organizationId)` on Membership; `UNIQUE(candidateId, jobId)` on Application; FKs use RESTRICT for
business records (jobs, applications, history, audit actors) so history cannot be silently destroyed; Membership cascades with its user/org.
Indexes: `Job(organizationId,status)`, `Job(status,publishedAt)`, `Application(jobId,stage)`, `Application(candidateId)`, `Membership(organizationId)`, history by `(applicationId, createdAt)`, audit by `(organizationId, createdAt)`.
Ownership: a Job belongs to exactly one Organization; an Application belongs to a candidate and, via its job, to one tenant.

## Permission matrix
| Action | Anonymous | Candidate | Recruiter (own org) | Admin (own org) |
|---|---|---|---|---|
| Browse published jobs | yes | yes | yes | yes |
| Apply to job | no | yes | yes (same rule) | yes |
| View own applications | no | yes | yes | yes |
| Create/edit/publish/close org jobs | no | no | yes | yes |
| View org applications, change stage | no | no | yes | yes |
| Org metrics | no | no | yes | yes |
| List/add members, view audit | no | no | no | yes |
| Create organization | no | yes (becomes ADMIN) | yes | yes |

## Request flow: recruiter moves a stage
`PATCH /orgs/:orgId/applications/:id/stage` -> global JwtAuthGuard (cookie -> user, tokenVersion check) -> ValidationPipe (UUIDs, enum, forbid unknown fields)
-> `ApplicationsService.changeStage` -> `OrgAccessService.requireRole(userId, orgId)` looks up the caller's **own** Membership row
-> transaction: `findFirst({id, job.organizationId = membership.organizationId})` -> state-machine check -> `updateMany` with `version` guard
-> insert history row -> insert audit event -> commit.

## API contracts (main five; full list in Swagger at `/docs`)
1. **POST /auth/register** (public, 5/min). Body `{email, name, password>=10}`. 201 `{id,email,name}` + `hf_token` cookie. 400 validation, 409 duplicate.
2. **POST /auth/login** (public, 10/min). Body `{email,password}`. 200 user + cookie. 401 generic.
3. **GET /jobs?q&location&type&page&pageSize** (public). 200 `{items,page,pageSize,total}`; only PUBLISHED. 400 bad query.
4. **POST /jobs/:id/applications** (auth). 201 application; 401; 404 not published; 409 duplicate.
5. **PATCH /orgs/:orgId/applications/:id/stage** (RECRUITER/ADMIN). Body `{toStage, expectedVersion}`. 200 `{id,stage,version}`; 403 not a member; 404 not in your org; 409 stale version; 422 illegal transition.
Also implemented: `POST /auth/logout`, `GET /auth/me`, `GET /jobs/:id`, `GET/POST /orgs/:orgId/jobs`, `PATCH|DELETE /orgs/:orgId/jobs/:id` (DELETE closes), `GET /me/applications`, `GET /orgs/:orgId/applications`, `POST /orgs`, `GET /orgs/:orgId`, `GET|POST /orgs/:orgId/members`, `GET /orgs/:orgId/audit`, `GET /orgs/:orgId/metrics`, `GET /health`, `GET /health/ready`.

## ADRs
1. **Modular monolith**: one deploy unit, transactions across modules, far less operational load for a learner.
2. **Membership table**: users are global identities; roles are per organization. Supports multi-org users and role changes without touching User.
3. **Tenant from membership**: URL `:orgId` only selects which of the caller's memberships to use; every write/query then uses `membership.organizationId`. Cross-tenant ids return 404; wrong org returns 403.
4. **Auth**: JWT in httpOnly, SameSite=Lax cookie (not readable by JS, mitigates XSS token theft). Revocation via `User.tokenVersion`. Cookie auth needs CSRF thought: SameSite=Lax plus JSON-only bodies and an explicit CORS allow-list are the current mitigations; add a CSRF token if you ever serve cross-site.
5. **Stage changes**: explicit state machine + optimistic `version` + history + audit in one transaction.
6. **No Redis/worker yet**: nothing needs caching or async work. Add when resume virus-scanning or email notifications arrive.
7. **Contracts**: Swagger JSON at `/docs-json`; `npm run gen:types` generates frontend types. Current `lib/types.ts` is hand-mirrored and should be replaced by generated types.

## Deployment plan (not executed)
Web (Next.js standalone image) and API (Nest image) on any container host; managed PostgreSQL 16. Choose providers and verify their current pricing yourself; no costs are asserted here.
Secrets: `DATABASE_URL`, `JWT_SECRET` (>=32 random chars), `WEB_ORIGIN` (comma-separated allow-list), `NEXT_PUBLIC_API_URL` (build-time).
Migrations: `npx prisma migrate deploy` on release before starting new API pods. Probes: liveness `/health`, readiness `/health/ready`.
Rollback: redeploy previous image; migrations should be backward compatible (expand, then contract); restore DB from backup only for data corruption.
Backups: managed-DB daily snapshots + periodic restore drill. Smoke test after deploy: health, list jobs, login, apply, recruiter 403/stage change.
Cookies across subdomains in production: serve web and API under the same site (e.g. `app.example.com` and `api.example.com`) so SameSite=Lax cookies work.
