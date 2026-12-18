# HireFlow Release Readiness Report

**Date:** 2026-12-17  
**Branch:** `main` (tracking `origin/main`)  
**Release decision:** **NOT READY for full role/workflow sign-off.** The automated checks and public flows pass, and the platform guard wiring defect was fixed and regression-tested. Candidate and recruiter demo sign-ins documented in the repo were rejected, so authenticated candidate, recruiter, organization-admin, and platform-admin UI workflows could not be completed without working test accounts. No real application, profile, organization, or membership data was changed.

## Summary of changes

- Registered `PlatformAdminGuard` as a local provider in both `OrgsModule` and `PlatformModule`. Nest resolves class guards from the controller module's injectable registry; absent providers are filtered out, so the decorators alone did not enforce platform-admin checks.
- Added module registration assertions and HTTP-level regression tests proving a non-platform user receives `403` on `POST /orgs` and `GET /admin/overview`.
- Rebuilt and restarted only the local API container. Prisma had no pending migrations; the database and web container were not recreated. No push or external deployment was performed.

## Group 1 — Public Job Board and Job Search

| Test | Status | Evidence |
|---|---|---|
| Public board loads and shows the four expected published jobs with organization, location, type, and description | **PASS** | In-app browser at `/` displayed Junior Software Engineer - Browser Test 1 (Acme Corp), DevOps Engineer (Globex Inc), Product Designer (Acme Corp), and Senior Backend Engineer (Acme Corp). |
| Keyword search | **PASS** | Searching `DevOps` returned one result, DevOps Engineer. |
| Location search and combined filters | **PASS** | `Colombo` + `Full time` returned the two Colombo full-time jobs. |
| Employment type filter | **PASS** | `Contract` returned Product Designer. |
| Clearing filters restores results | **PASS** | Clearing the type filter restored all four jobs. |
| Pagination | **PARTIAL** | Public API request `GET /jobs?page=2&pageSize=2` returned page 2 of 2 with two items. The UI has four total jobs and a page size of six, so its Next control is disabled and UI page navigation could not be exercised. |
| Job detail navigation | **PASS** | Opening the first job link reached its matching `/jobs/<id>` detail page and displayed the matching title, company, location, and employment type. |
| Draft/closed jobs hidden | **PASS** | Read-only DB query selected only IDs/statuses for three non-published jobs; public `GET /jobs/:id` returned `404` for all three (two DRAFT, one CLOSED). |

## Group 2 — Candidate Workflows and Edge Cases

| Test | Status | Evidence |
|---|---|---|
| Candidate login with documented demo account | **FAIL** | The documented candidate demo sign-in returned the app's generic “Invalid email or password” response. This does not establish whether the account is absent or its documented credential is stale. |
| Invalid login handling | **PASS** | A deliberately nonexistent test identity received the generic “Invalid email or password” message. No credential value is recorded here. |
| Registration form validation | **PASS** | Submitting the empty registration form showed required name, valid email, and minimum password-length errors. No account was created. |
| Apply while unauthenticated | **PASS** | Selecting Apply for a public job redirected to `/login`; no application was created. |
| Duplicate application and unpublished-job handling | **PASS (automated)** | `backend/test/security.spec.ts` covers database duplicate key mapping to `409` and rejects draft/closed job applications as not found. |
| Registration persistence, successful login/logout, My Applications, application history, profile edit/persistence, invalid profile values, and candidate-to-candidate privacy | **BLOCKED** | Requires a working authenticated candidate test account. The demo login was rejected. The existing personal profile mentioned in the request was not accessed or changed. |

## Group 3 — Recruiter Workflows

| Test | Status | Evidence |
|---|---|---|
| Recruiter login | **FAIL** | The documented recruiter demo sign-in returned “Invalid email or password”; no additional credential guesses were made. |
| Dashboard metrics, organization switching, vacancy create/edit/publish/unpublish/close, candidate details, and stage history in the UI | **BLOCKED** | Requires a working recruiter session. No vacancy or application was changed. |
| Role enforcement, cross-org stage update, invalid stage transitions, and optimistic concurrency | **PASS (automated)** | `backend/test/security.spec.ts` verifies membership authorization, tenant-scoped application lookup, invalid transitions, stale versions, and history/audit writes only on success. |

## Group 4 — Organization Admin

| Test | Status | Evidence |
|---|---|---|
| Admin overview, member listing/assignment/role changes/removal, audit, and settings in UI | **BLOCKED** | No authenticated organization-admin session was available. No memberships or organization settings were changed. |
| Recruiter cannot manage members; last admin cannot be removed or demoted; membership IDs are tenant-scoped | **PASS (automated)** | `backend/test/orgs.spec.ts` covers these cases, including no deletion for forbidden requests and last-admin `409` protection. |

## Group 5 — Platform Admin

| Test | Status | Evidence |
|---|---|---|
| Platform dashboard, organization/user listings and details, create organization, user assignment, and multi-org membership in UI | **BLOCKED** | Authenticated platform-admin access was unavailable. No organization or membership was created or changed. |
| Guard rejects regular users and allows a platform admin | **PASS (automated)** | `backend/test/platform.spec.ts` covers 401 for no user, 403 for a non-platform user (including an org admin), and allow for a platform admin. HTTP-level tests cover denial at the actual module routes. |

## Group 6 — Protected Routes and Authorization

| Test | Status | Evidence |
|---|---|---|
| Unauthenticated page access | **PASS** | Direct browser navigation to `/dashboard`, `/me/applications`, `/profile`, recruiter routes, admin routes, and platform routes redirected to `/login` (15 paths checked). |
| Missing/invalid API cookie | **PASS** | After the API rebuild, `GET /me/profile`, `GET /admin/overview`, and `POST /orgs` with an intentionally invalid cookie returned `401`. The POST used an empty body and was rejected before any write. |
| Platform guard module wiring | **PASS** | HTTP tests in `backend/test/platform.spec.ts` instantiate the real `OrgsModule` and `PlatformModule`; a non-platform identity receives `403` on `POST /orgs` and `GET /admin/overview`. |
| Expired JWT and valid live-user authorization through browser login | **NOT TESTED** | No valid demo login was available to create a live authenticated browser session; no expired token was available. Unit/HTTP tests cover the guard, but this is not a live-account test. |

## Group 7 — Cross-Organization Security

| Test | Status | Evidence |
|---|---|---|
| Cross-org application update/IDOR attempts | **PASS (automated)** | `backend/test/security.spec.ts` verifies `403` for a user without membership in the URL org and `404` when an Org B application ID is requested under Org A; no update/history write occurs. |
| Candidate details require an application link in the caller's organization | **PASS (automated)** | `backend/test/platform.spec.ts` verifies membership-scoped lookup, no candidate user read before an application link, and only the matching org's applications returned. |
| Draft/closed public detail leakage | **PASS** | Three non-published database rows returned `404` from public detail routes. |
| Live org switching, cross-org recruiter visibility, and dashboard error/metric isolation | **BLOCKED** | Requires authenticated users with memberships in the relevant organizations. No such sessions were available. |

## Group 8 — Final Regression and Release Verification

| Check | Status | Evidence |
|---|---|---|
| Backend automated tests | **PASS** | Final `npm test`: 5 suites, 41 tests passed. |
| Backend TypeScript check | **PASS** | Final `npm run typecheck` passed. |
| Frontend TypeScript check | **PASS** | `npm run typecheck` passed. |
| Frontend production build | **PASS** | `npm run build` compiled successfully and generated all 19 routes. |
| Prisma schema validation | **PASS** | `npx --no-install prisma validate`: schema valid. |
| Migration consistency | **PASS** | `docker compose exec -T api npx prisma migrate status`: database schema up to date; two migrations found. |
| Docker Compose configuration | **PASS** | `docker compose config -q` completed successfully. |
| Docker services | **PASS** | After API rebuild: API and web running; PostgreSQL running and healthy. Only API was rebuilt/restarted. |
| API health/readiness | **PASS** | After API rebuild, `/health` and `/health/ready` both returned `200`. |
| Frontend-to-backend connection | **PASS** | Public board loaded job data; browser login requests received the API's generic authentication response. No browser console errors were observed on the board. |
| Cookie/CORS configuration | **PASS (static plus browser request)** | `backend/src/auth/auth.controller.ts` sets an HTTP-only cookie, SameSite Lax, Secure in production, and a seven-day max age. `backend/src/main.ts` uses an explicit `WEB_ORIGIN` allowlist with credentials. |
| Committed secrets / debug code | **PASS** | No tracked `.env` or `.env.local` file; only `.env.example` is tracked. Secret values were not printed. Debug scan found only intentional CLI output in seed/grant scripts; no private-key block was found. |
| Git state | **PASS** | Branch remains `main` tracking `origin/main`. Working tree contains the two guard-provider changes, regression tests, and this report. No commit was created. |

## Files changed

- `backend/src/orgs/orgs.module.ts` — registers `PlatformAdminGuard` for the `POST /orgs` guard.
- `backend/src/platform/platform.module.ts` — registers `PlatformAdminGuard` for platform admin routes.
- `backend/test/platform.spec.ts` — adds module-provider assertions and two HTTP-level denial tests.
- `docs/RELEASE_READINESS_REPORT.md` — this report.

## Remaining release blockers

1. Restore or document working, non-production candidate/recruiter/admin test accounts. The credentials documented in the repo were rejected for candidate and recruiter sign-in; no passwords were guessed or reset.
2. With those accounts, run the remaining authenticated UI flows, especially candidate profile persistence, recruiter vacancy and pipeline actions, organization admin screens, and platform admin screens. Use disposable test records for any writes.
3. Complete live cross-organization and expired-token checks. Existing automated tests cover core tenant scoping and guard behavior, but they do not replace live-role verification.

No database rows were added, edited, or removed during this run. The database schema was already up to date before the API rebuild.
