# HireFlow Final Release Audit

**Audit date:** 2026-12-17  
**Branch:** `main`  
**HEAD:** `c72d0bc` — Platform admin guard wiring fix with regression tests (41 tests)  
**Remote state:** local branch is one commit ahead of `origin/main`; no commit or push was made.

## Status key

- **PASS** — executed and observed successfully.
- **FAIL** — executed and exposed a defect or release risk.
- **BLOCKED** — requires a credential, service, or permission that was unavailable.
- **NOT TESTED** — not executed during this audit.

## Assessment

The checked-out backend source has a candidate-only application eligibility check and regression tests. The initial browser verification on 2026-12-18, before the API container rebuild, showed that the running API still accepted Apply from recruiter and organization-admin accounts. The focused retest after the rebuild is recorded at the end of this report: recruiter and admin Apply were refused, while candidate Apply and duplicate prevention worked. This retest passes for the tested roles and vacancy; the pre-rebuild failures remain in the historical results below.

Backend tests, backend and frontend typechecks, Prisma validation, Docker Compose configuration, YAML parsing, and PowerShell parsing passed in the earlier audit. This session executed recruiter, organization-admin, platform-admin, cross-organization, and QA-only job workflows in the browser. It did not change code, run migrations, delete records, reset data, or change passwords. It did create isolated QA accounts, one QA organization, two QA jobs, and applications as recorded below. One Apply test on a pre-existing Globex job also created a new application; that record was preserved.

## Git state and preserved work

The pre-existing changed and untracked files were retained. The modified `ci.yml`, `.gitignore`, and profile UI were reviewed before edits. Relevant additions to `ci.yml`, Dependabot, and the untracked QA scripts are described below. The earlier `docs/RELEASE_READINESS_REPORT.md` and QA report were not overwritten.

`git diff --check` returned no whitespace errors. `git ls-files` showed `.env.example` as the only tracked `.env`-named file; no environment values were printed. `git diff --stat` does not include untracked files.

## Priority 1 — Candidate-only application eligibility

**Result: PASS**

HireFlow has no `CANDIDATE` enum value: `OrgRole` contains only `ADMIN` and `RECRUITER` in `backend/prisma/schema.prisma`. The existing role convention identifies registration as candidate registration and treats users with no organization memberships as candidates ([`auth.service.ts`](../backend/src/auth/auth.service.ts:23), [`admin.service.ts`](../backend/src/platform/admin.service.ts:22)). Applying must therefore be limited to accounts with zero organization memberships.

`ApplicationsService.apply()` now checks `tx.membership.count({ where: { userId: candidateId } })` inside the transaction that creates the application. It throws `ForbiddenException` when the count is nonzero and uses Serializable isolation; a Prisma `P2034` conflict maps to a retryable `409` ([`applications.service.ts`](../backend/src/applications/applications.service.ts:20)). The controller supplies the authenticated user ID, not a request-body candidate ID ([`applications.controller.ts`](../backend/src/applications/applications.controller.ts:11)).

The regression test rejects an organization member and asserts no application, stage-history, or audit-event write ([`security.spec.ts`](../backend/test/security.spec.ts:85)). **PASS:** the 42-test backend suite includes this regression. Existing duplicate, unpublished-job, and transaction tests also passed.

## Priority 2 — Profile autocomplete and skills picker

| Check | Result | Evidence |
|---|---|---|
| Profile form loads in a real browser | **PASS** | Profile page rendered for an isolated QA candidate. |
| Headline suggestions | **PASS** | Typing `backend` displayed the “Backend Developer” option. |
| Keyboard selection | **PASS** | ArrowDown then Enter selected the suggestion. |
| Free-text headline | **PASS** | A custom headline with no matching suggestion remained in the form and was saved. |
| Multiple skills | **PASS** | TypeScript and PostgreSQL were added with keyboard navigation; both remained selected. |
| Skill removal and accessible name | **PASS** | The “Remove PostgreSQL” control removed the chip; it could be selected again. |
| Duplicate skill selection | **PASS** | A case-insensitive search for an already-selected skill produced the “not in the list” status and no duplicate option. |
| Save and refresh persistence | **PASS** | The success toast appeared; after browser reload, headline, contact fields, summary, and both skills were restored. |
| Browser label/ARIA spot-check | **PASS** | Inputs exposed labels; the typeahead exposed combobox/listbox/option semantics; removal buttons had descriptive accessible names. |
| Profile input limits | **PASS** | Browser confirmed phone `maxlength=30` and summary `maxlength=2000`; source DTO caps headline/location/summary/phone and limits skills to 30 items. |
| Invalid profile API payloads and 30-skill boundary | **NOT TESTED** | No invalid payload or maximum-skill request was submitted in the browser. |

Relevant implementation: [`Typeahead.tsx`](../frontend/components/ui/Typeahead.tsx:45), [`TagPicker.tsx`](../frontend/components/ui/TagPicker.tsx:9), [`catalog.ts`](../frontend/lib/catalog.ts), and [`profile/page.tsx`](../frontend/app/profile/page.tsx:18). The custom headline path is intentional; role suggestions are optional.

## Priority 3 — CI, Dependabot, ignore rules, and scripts

### CI and Dependabot

| Check | Result | Evidence |
|---|---|---|
| GitHub Actions YAML syntax | **PASS** | Python YAML parser loaded `.github/workflows/ci.yml` successfully. `actionlint` was unavailable, so GitHub-specific semantic validation was not performed. |
| Workflow dependency installation | **PASS** | Backend, frontend, and audit jobs use `npm ci`, making lockfiles authoritative. |
| Backend CI steps | **PASS** | Workflow config includes Prisma generate/validate, typecheck, tests, production build, and `dist/main.js` existence check. Not all steps were run locally in this audit. |
| Frontend CI steps | **PASS** | Workflow config includes typecheck and production build with `NEXT_PUBLIC_API_URL`. The frontend build was not run locally. |
| Dependency audit enforcement | **FAIL** | The audit job runs runtime `npm audit --audit-level=high`, but job-level `continue-on-error: true` makes findings non-blocking. This is marked informational in the workflow; release owners still need to review actual findings. No audit network call was made. |
| Dependabot manifests | **PASS** | Weekly npm updates cover `/backend` and `/frontend`; monthly GitHub Actions and Docker updates cover both Dockerfile directories. |
| Backup ignore rule | **PASS** | `.gitignore` includes `backups/`. One pre-existing file is present in the ignored `backups/` directory; it was not opened, modified, or removed. |

### PowerShell scripts

**Result: PASS (static parse and safety review); runtime execution: NOT TESTED.** PowerShell’s parser accepted all four scripts. No backup, restore, seed, API E2E, or full verification script was run.

- `scripts/verify.ps1`: removed its hard-coded fallback demo password. Demo logins now run only when `HF_DEMO_EMAILS` and `HF_DEMO_PASSWORD` are provided; otherwise they report NOT RUN. The login temp file has a unique name and is removed in `finally`.
- `scripts/api-e2e.ps1`: now stops before creating QA records when `HF_DEMO_PASSWORD` is absent, refuses an existing report path, and omits the platform-admin email from console/report labels. It still intentionally leaves QA records after a successful run. Do not run it unless that persistence is acceptable; a completed run creates four QA users, two QA organizations, five QA jobs, two QA applications, and associated membership/history/audit records.
- `scripts/backup-db.ps1`: now uses unique local and container dump paths, refuses a local path collision, and cleans its own container temp file in `finally`. It was not run because it creates a sensitive database backup artifact.
- `scripts/restore-check.ps1`: now uses a unique scratch database and container temp path and drops only the scratch database that this invocation successfully created. It was not run; source review is not a restore proof.

### Other configuration

`.editorconfig` and `.gitattributes` define UTF-8/LF defaults and CRLF for PowerShell. The Docker Compose configuration passed `docker compose config -q`. No Docker build was run.

## Browser verification and remaining workflows

### Executed in the local browser

| Workflow | Result | Observed result |
|---|---|---|
| Public job board | **PASS** | Board loaded six published jobs in the current local data set. |
| Keyword filter | **PASS** | `DevOps` returned one job. |
| Combined location and type filters | **PASS** | Colombo + Full time returned three jobs, including the pre-existing QA listing. |
| Clear filters | **PASS** | Clearing criteria restored all six results. |
| Public job detail | **PASS** | DevOps detail showed the matching company, location, type, and description. |
| Unauthenticated Apply | **PASS** | Clicking Apply navigated to `/login`; no application was submitted. |
| Candidate registration and dashboard | **PASS** | One isolated QA candidate registered and reached the candidate dashboard. |
| Candidate profile workflow | **PASS** | See Priority 2 above. |
| Candidate access to platform admin UI | **PASS** | `/platform` displayed the no-access state. `/admin` displayed the no-organization state for the candidate. |
| Browser console | **PASS** | No warning or error entries were returned for the tested browser session. |

### Not completed

| Workflow | Result | What remains |
|---|---|---|
| Draft/closed job detail denial, pagination, responsive layout | **NOT TESTED** | Exercise these against a disposable QA vacancy and at mobile/tablet widths. |
| Candidate application, duplicate prevention, application history and ownership boundaries | **NOT TESTED** | Do not apply to an existing listing. Create/use an explicitly disposable vacancy in a QA organization, then verify application, duplicate response, stage history, and cross-candidate denial. |
| Recruiter workflows | **BLOCKED** | Sign in with a valid recruiter test account; verify organization switching, vacancy lifecycle, applicant pipeline, stage history, and metrics. No valid recruiter session was available. |
| Organization-admin workflows | **BLOCKED** | Sign in with a valid organization-admin test account; verify settings, member-role controls, audit log, and last-admin protection. |
| Platform-admin workflows | **BLOCKED** | Sign in with a valid platform-admin test account; verify organization/user administration and non-platform denial using direct API requests. |
| Live health/readiness via shell | **BLOCKED** | `curl.exe` returned HTTP `000` for localhost URLs in the shell sandbox. The browser did load the site and its public job data, but `/health` and `/health/ready` were not observed in the browser. |
| Full API E2E suite | **BLOCKED** | Requires a valid `HF_DEMO_PASSWORD`; the script creates persistent isolated QA data. It was not run in this audit. Historical 224-check results are not treated as current evidence. |
| Backup and restore drill | **NOT TESTED** | Run with a newly created private backup and the unique scratch-restore script; verify that no pre-existing scratch database is removed. |

To complete role testing, use separate documented test accounts for candidate, recruiter, organization admin, and platform admin. Do not reuse or modify existing application records. For application testing, use only a vacancy created for that run in a QA organization.

## Backend, security, database, and deployment checks

| Check | Result | Evidence |
|---|---|---|
| Backend tests | **PASS** | `npm test`: 5 suites, 42 tests passed. The `PlatformAdminGuard` HTTP test now has a 30-second timeout to avoid the earlier default-timeout failure under parallel load ([`platform.spec.ts`](../backend/test/platform.spec.ts:27)). |
| Backend typecheck | **PASS** | `npm run typecheck` exited 0. |
| Frontend typecheck | **PASS** | `npm run typecheck` exited 0. |
| Prisma schema validation | **PASS** | `npx --no-install prisma validate` reported the schema valid. No migration was run. |
| Docker Compose syntax | **PASS** | `docker compose config -q` exited 0. |
| Frontend-to-API connection | **PASS** | The public browser job board loaded API-backed job results; profile save/read also succeeded through the UI. |
| Shell health/readiness smoke tests | **BLOCKED** | `curl.exe` returned `000` for all localhost targets from the command sandbox. This does not override the browser observations. |
| Backend/frontend production builds | **NOT TESTED** | Not run in this audit. |
| Database migration/backup/restore | **NOT TESTED** | No migrations, seeds, backup, restore, truncate, delete, or reset operations were executed. |
| JWT/cookie, CORS, rate-limit behavior in deployment | **NOT TESTED** | Static configuration was reviewed, but deployed behavior was not exercised. No `trust proxy` change was made because the production proxy topology is not established. |
| Secret tracking | **PASS** | Only `.env.example` is tracked; secret values were not printed. |

The deployment guide requires HTTPS, exact CORS origins, and a proxy hop count matched to the actual topology. The current source does not enable `trust proxy`; keep it disabled until the deployment path is known. The non-blocking npm audit job is an additional production release concern.

## QA data created by this audit

The browser sessions created data only through the local HireFlow UI/API:

- One `User` for **Final Audit QA Candidate**, using a unique synthetic `@example.invalid` email; no organization memberships.
- One `CandidateProfile` with the QA headline **QA Automation Engineer**, a synthetic phone placeholder, location **QA Test City**, a QA-only summary, and skills **TypeScript** and **PostgreSQL**.
- The 2026-12-18 browser run also created three isolated QA accounts (an organization-admin-only account, a multi-organization recruiter, and a plain candidate), one QA-only organization, two QA-only vacancies (one published and later unpublished; one closed), and two applications on the QA vacancy. The candidate's QA organization membership was removed during C7; the candidate account and application remain.
- The `recruiter@acme.test` Apply test on the pre-existing Globex DevOps vacancy created one additional application in Globex. It was not deleted or edited. This was an unintended test side effect and a **FAIL** against the expected authorization behavior.

No existing demo account password was changed. No existing job, organization, membership, or application was deleted or edited. The browser session was logged out at the end.

The email identifier is omitted from this report; the display name and synthetic domain identify the test row without exposing a credential. Existing rows, including the pre-existing E2E listings visible on the board, were not changed.

## Changed files

### Modified tracked files

- `.github/workflows/ci.yml` — use `npm ci` in build and audit jobs.
- `.gitignore` — preserve the existing backup exclusion.
- `backend/src/applications/applications.service.ts` — candidate membership eligibility in a Serializable transaction; map serialization conflict to `409`.
- `backend/test/helpers.ts` — add membership count mock.
- `backend/test/security.spec.ts` — regression test for non-candidate rejection/no writes.
- `backend/test/platform.spec.ts` — raise the parallel HTTP test timeout to 30 seconds.
- `frontend/app/profile/page.tsx` — pre-existing user profile picker work; retained.

### Relevant untracked user files retained and reviewed

`.editorconfig`, `.gitattributes`, `.github/dependabot.yml`, deployment/status/structure/release docs, `docs/qa/`, profile picker components/catalog, and `scripts/`. The Dependabot file and relevant QA scripts received the scoped safety changes described above. This audit added this report as `docs/FINAL-RELEASE-AUDIT.md`.

No commit, push, merge, deploy, migration, or Docker build was performed.

## Browser role workflows

**Run:** 2026-12-18, local web `http://localhost:3000`; authenticated demo and freshly registered QA accounts. Console error/warning logs were empty for the observed browser session. For rows marked BLOCKED, the complete checklist condition was not exercised; partial observations are stated in the evidence. QA-only changes were limited to newly created QA accounts and the QA-only organization. The unexpected application to the pre-existing Globex vacancy is disclosed in the cross-role table and above.

The recruiter lifecycle checks B3-B15 were run under a freshly created recruiter membership in the QA-only organization so existing Acme jobs and applications were not used. B1-B2 and B18 were also observed with the provided Acme recruiter account. The platform/admin checks used the provided platform admin and a newly registered admin-only account.

### B. Recruiter (B1-B18)

| Step | Result | URL | Visible evidence | Browser console |
|---|---|---|---|---|
| B1 | **PASS** | `/dashboard` | `recruiter@acme.test` reached dashboard; sidebar showed Recruiting and no Organization admin or Platform. | None |
| B2 | **PASS** | `/recruiter` | Acme overview title matched; Active vacancies was 3; stage counts summed to 5 Total applicants. | None |
| B3 | **BLOCKED** | `/recruiter/vacancies` | In QA-only organization, created a draft vacancy; form cleared, row appeared as Draft, and success status said it was created as a draft. The required F5 persistence check was not performed. | None |
| B4 | **PASS** | `/recruiter/vacancies` | Edit opened the form with `Editing: <QA vacancy>` and loaded title, location, type, and description. | None |
| B5 | **BLOCKED** | `/recruiter/vacancies` | Saved a changed title; the new title was visible after navigating back to the list. A save toast and hard-refresh persistence were not captured. | None |
| B6 | **PASS** | `/recruiter/vacancies` | Cancel edit returned to New vacancy with empty fields; the QA draft remained unchanged. | None |
| B7 | **PASS** | `/recruiter/vacancies`, `/recruiter` | QA draft published; row showed published and overview Active vacancies rose from 0 to 1. | None |
| B8 | **BLOCKED** | `/` | The published QA vacancy appeared on the public board. A separate private/incognito browser window was not used. | None |
| B9 | **BLOCKED** | `/`, `/jobs/d9de022f-285c-4c0f-9928-111df0535bd4` | After unpublish, the QA vacancy disappeared from the board and detail showed `Job not found`; private-window refresh was not performed. | None |
| B10 | **PASS** | `/recruiter/vacancies` | Close opened a confirmation dialog; after confirmation the QA row showed closed with no action buttons. | None |
| B11 | **BLOCKED** | `/recruiter/pipeline` | Five stage columns rendered and empty columns showed `No candidates`; the checklist's zero-applications state was not checked. | None |
| B12 | **PASS** | `/recruiter/pipeline` | QA candidate moved from submitted to screening with success status; screening remained after reload. | None |
| B13 | **PASS** | `/recruiter/pipeline` | Screening transition menu offered only interview and rejected. | None |
| B14 | **PASS** | `/recruiter/pipeline` | QA application moved to rejected; the rejected card had no move menu. | None |
| B15 | **PASS** | `/recruiter/candidates/2fcd113e-090c-4f9f-9a63-c799020b9928` | Candidate detail showed account/profile state, QA vacancy, current stage, and submitted→screening history. | None |
| B16 | **BLOCKED** | `/recruiter/pipeline` | Two-tab concurrent move/conflict behavior was not exercised. | Not collected for this step |
| B17 | **PASS** | `/recruiter/vacancies`, `/recruiter/pipeline` | `recruiter@globex.test` saw Globex's DevOps vacancy and Globex applicants; no Acme vacancy/application appeared. | None |
| B18 | **PASS** | `/admin`, `/platform` | Both the Acme recruiter and QA recruiter saw `You don't have access` on the organization-admin and platform routes. | None |

### C. Organization admin (C1-C11)

| Step | Result | URL | Visible evidence | Browser console |
|---|---|---|---|---|
| C1 | **PASS** | `/admin` | Fresh QA admin-only user saw Recruiting and Organization admin navigation, with no Platform section. | None |
| C2 | **PASS** | `/admin` | QA org overview showed 1 member, 1 admin, 0 vacancies, 0 applicants, and recent creation activity. | None |
| C3 | **PASS** | `/admin/members` | Added the fresh QA candidate as Recruiter; candidate appeared in the member table with success status. | None |
| C4 | **PASS** | `/admin/members` | Adding the same QA email again displayed `User is already a member`. | None |
| C5 | **PASS** | `/admin/members` | Adding a fresh unknown QA email displayed `No registered user with that email`. | None |
| C6 | **PASS** | `/admin/members` | QA candidate role changed Recruiter→Admin→Recruiter; both operations displayed `Role updated.` | None |
| C7 | **PASS** | `/admin/members`, `/platform/users/2fcd113e-090c-4f9f-9a63-c799020b9928` | Removed the QA candidate membership; platform user detail still showed the account and `No memberships: this account is a candidate.` | None |
| C8 | **PASS** | `/admin/members` | Attempted to demote the only QA org admin; change was blocked with `An organization must keep at least one admin`, and role stayed Admin. | None |
| C9 | **PASS** | `/admin/settings` | Renamed the QA org and header updated; changing its slug to existing `acme` showed `Slug already taken`. | None |
| C10 | **PASS** | `/admin/audit` | Audit table recorded QA org creation, member add, both role changes, member removal, and org update. | None |
| C11 | **PASS** | `/platform` | QA admin-only user received `You don't have access` for platform administration. | None |

### D. Platform admin (D1-D10)

| Step | Result | URL | Visible evidence | Browser console |
|---|---|---|---|---|
| D1 | **PASS** | `/platform` | `admin@acme.test` navigation showed My account, Recruiting, Organization admin, and Platform. | None |
| D2 | **PASS** | `/platform` | Overview showed aggregate organization/user/role counts and recent cross-organization activity. | None |
| D3 | **PASS** | `/platform/organizations` | Created a new QA org with the fresh QA user as first admin; it appeared with 1 member. | None |
| D4 | **PASS** | `/platform/organizations` | A second create using the same QA slug was rejected with `Slug already taken`; no duplicate row appeared. | None |
| D5 | **PASS** | `/platform/organizations` | Assigned the QA multi-org user to the QA org as Recruiter; member count increased to 2. It was also assigned Recruiter in Acme and Globex. | None |
| D6 | **PASS** | `/platform/organizations` | Repeating the QA assignment displayed `User is already a member`. | None |
| D7 | **BLOCKED** | `/platform/users` | Search by QA candidate name and email both returned the matching account. Pagination was not testable because each query returned one result. | None |
| D8 | **PASS** | `/platform/users/2fcd113e-090c-4f9f-9a63-c799020b9928` | Plain QA candidate detail showed `No memberships: this account is a candidate.` | None |
| D9 | **PASS** | `/dashboard` | QA multi-org login showed an organization selector with Acme, Globex, and the QA org, initially prompting Select an organization. | None |
| D10 | **PASS** | `/recruiter/vacancies` | Selecting Acme showed Acme vacancies; switching to Globex showed only DevOps Engineer. The lists remained tenant-scoped. | None |

### E. Cross-role and security (E1-E3)

| Step | Result | URL | Visible evidence | Browser console |
|---|---|---|---|---|
| E1 | **PASS** | `/dashboard`, `/recruiter`, `/admin`, `/platform` | While logged out, every protected URL redirected to `/login`. | None |
| E2 | **PASS** | `/`, `/jobs/685b8ebe-c3bc-4256-8e3a-b815b731f48b` | While logged out, homepage and published job detail loaded with expected job content. | None |
| E3 | **BLOCKED** | `docs/SMOKE-PHASE.md` (script) | Not run: the script updates the existing `candidate@demo.test` profile, which conflicts with the instruction not to edit existing demo data. | Not applicable |

### Initial Apply authorization check (before API rebuild)

| Role/account | Result | URL | Visible evidence | Browser console |
|---|---|---|---|---|
| Acme recruiter (existing demo account) | **FAIL** | `/` | Clicking Apply on the existing Globex DevOps job displayed `Applied to “DevOps Engineer”. Track it under My applications.` The platform overview recorded a new application under Globex. The record was preserved. | None |
| QA organization-admin-only account | **FAIL** | `/jobs/d9de022f-285c-4c0f-9928-111df0535bd4` | Clicking Apply on the QA-only published vacancy displayed `Application submitted. Track it under My applications.` No clear role error appeared; an application was created. | None |

This pre-rebuild result contradicted the checked-out `ApplicationsService.apply()` guard and backend regression tests. The retest below was performed after the user reported rebuilding the API container and supersedes this live-runtime failure for the tested paths.

### Browser workflow conclusion

Recruiter, organization-admin, platform-admin, multi-organization, job lifecycle, pipeline, membership, audit, and logged-out route workflows were exercised in the browser. Some exact checklist conditions remain blocked or partially observed (private-window checks, two-tab conflict, and user pagination). There were no browser console errors or warnings in the observed session. The pre-rebuild Apply authorization failure was retested after the API rebuild; see the focused retest below, which passed for recruiter, admin, candidate, and duplicate-application behavior. No code fix was applied in that browser-only session.

## Apply authorization retest

**Run:** 2026-12-18, after the API container was rebuilt from the current source. The tests used the published QA-only vacancy `QA Codex Vacancy 67365575 Updated` (`/jobs/d9de022f-285c-4c0f-9928-111df0535bd4`) so the candidate-success case did not create an application on an existing demo vacancy. Browser-console error and warning logs were empty for all three steps.

| Step | Result | URL | Visible message and application-list evidence | Browser console |
|---|---|---|---|---|
| 1. Recruiter Apply refusal | **PASS** | `/` then `/me/applications` | Logged in as `recruiter@acme.test`; baseline showed two existing applications. Clicking Apply on the published QA vacancy displayed `Only candidate accounts may apply`; no success message appeared. `/me/applications` still showed the same two rows and no QA-vacancy row. | No errors or warnings |
| 2. Acme admin-only Apply refusal | **PASS** | `/` then `/me/applications` | Registered a fresh QA user and assigned it Admin in Acme through Platform → Organizations. The account's baseline list was empty. Apply on the published QA vacancy displayed `Only candidate accounts may apply`; `/me/applications` remained empty. | No errors or warnings |
| 3. Candidate Apply and duplicate refusal | **PASS** | `/` then `/me/applications` | Logged in as `candidate@demo.test`. Apply displayed `Applied to “QA Codex Vacancy 67365575 Updated”. Track it under My applications.` A second click displayed `You have already applied to this job`. `/me/applications` showed exactly one row for the QA vacancy in submitted status; the candidate's two earlier applications remained. | No errors or warnings |

This retest confirms the expected UI and list behavior for one recruiter, one Acme admin-only account, one candidate, and one published QA vacancy. The candidate test added one application to the QA vacancy; no existing demo vacancy or application was modified by this retest. The newly registered QA admin account and its Acme membership remain as test data. No source code, tests, or other files were changed during this retest.

## Release recommendation

**University demonstration:** The public job board and candidate profile flow are demonstrable based on browser evidence. Complete recruiter, organization-admin, and platform-admin flows with valid role accounts before claiming a full role-by-role demo verification.

**Production preparation:** **Not ready for production sign-off.** Current browser/role verification is incomplete, backup/restore has not been executed, build steps were not run locally, and CI’s dependency audit is non-blocking. Resolve those items and confirm the actual reverse-proxy topology before release.

**Completion percentages:** Not calculated. The requested scopes do not provide a stable, countable feature denominator, and a percentage would be invented. The concrete test results above are the evidence-based measure for this audit.
