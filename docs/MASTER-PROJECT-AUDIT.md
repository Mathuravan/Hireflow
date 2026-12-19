# HireFlow — Stage 1 project audit and roadmap

**Date:** 2026-12-19 · **Scope:** local, read-only product inventory and validation. This document is the only intended workspace change. No browser session, build, install, migration, seed, deployment, commit, or push was performed.

## Git and validation

| Check | Result | Evidence |
|---|---|---|
| Branch and working tree | PASS | Initial git status --short --branch: main...origin/main [ahead 6]; no tracked changes or untracked files listed. |
| Ahead / behind | PASS | git rev-list --left-right --count origin/main...HEAD returned 0 6: zero behind, six ahead of the local remote-tracking reference. No fetch was performed. |
| Recent commits | PASS | HEAD fee0bab (documentation); preceding commits 7f6a427, 55421c3, 285d33f and d695a6f. |
| Backend typecheck | PASS | npm run typecheck -- --incremental false exited 0; npm warned about the unknown CLI config and printed tsc --noEmit -p tsconfig.json. |
| Frontend typecheck | PASS | Same invocation exited 0; npm warned about the unknown CLI config and printed tsc --noEmit. |
| Prisma validation | PASS | npx --no-install prisma validate exited 0: schema is valid. |
| Compose configuration | PASS | docker compose config -q exited 0 with no output. This does not validate a deployment. |
| Backend tests | PARTIAL | The functional stage-machine spec ran: 1 suite, 8 tests passed, exit 0. npm warned about the CLI flags; Jest reported the stage-machine path only. The full suite includes security-specific tests and was not run. |
| Browser and production builds | NOT TESTED | No browser verification or production builds were run in this stage. |

## Feature inventory

“Implemented” below means the listed source routes, models or UI entry points were observed. Typechecks passed, but do not establish end-to-end behavior. Test filenames indicate existing coverage, not tests executed in this stage. Only the stage-machine test was run.

| Area | Inventory status | Files / endpoints / models | Tests and gaps |
|---|---|---|---|
| Auth | IMPLEMENTED NOT VERIFIED | backend/src/auth/auth.controller.ts:18–44; /auth/register, /auth/login, /auth/logout, /auth/me; User. Frontend login and register pages. | auth.spec.ts exists; current browser behavior not tested. Password reset and invitations have no observed routes. Security assessment BLOCKED. |
| Public website | IMPLEMENTED NOT VERIFIED | frontend/app/page.tsx, frontend/components/JobBoard.tsx:8–39, frontend/app/jobs/[id]/page.tsx; GET /jobs and /jobs/:id; Job. | Board implements filters and paging; no browser test this stage. No dedicated public marketing pages identified in the inspected routes. |
| Candidate portal | IMPLEMENTED NOT VERIFIED | frontend/app/dashboard/page.tsx:12–38, app/me/applications/page.tsx, app/profile/page.tsx:53–68; GET /me/applications, GET/PUT /me/profile, POST /jobs/:id/applications; CandidateProfile, Application, ApplicationStageHistory. | Profile tests in platform.spec.ts; not run. Dashboard stage counts use only the first 50 loaded applications. No withdrawal flow identified. |
| Recruiter portal | PARTIAL | frontend/app/recruiter/{page,vacancies/page,pipeline/page,candidates/[id]/page}.tsx; backend/src/jobs/jobs.controller.ts:14–25, applications.controller.ts:17–20, platform/candidates.controller.ts:5–8, metrics/metrics.controller.ts:5–8; Job, Application, stage history. | Stage transitions: stage-machine.spec.ts PASS (8). Other portal behavior NOT TESTED. Pipeline pagination needs product verification. |
| Organization admin | IMPLEMENTED NOT VERIFIED | frontend/app/admin/{page,members/page,settings/page,audit/page}.tsx; backend/src/orgs/orgs.controller.ts:7–29; /orgs/:orgId, /members and /audit; Organization, Membership, AuditEvent. | orgs.spec.ts exists; not run. Browser behavior NOT TESTED. |
| Platform admin | IMPLEMENTED NOT VERIFIED | frontend/app/platform/{page,organizations/page,users/page}.tsx; backend/src/platform/admin.controller.ts:9–20; /admin/overview, /admin/orgs, /admin/users; User, Organization, Membership. | platform.spec.ts exists; not run. Browser behavior NOT TESTED. |
| Resume upload | MISSING | No resume model or upload route in the inspected schema and controller inventory. | No upload test identified. Decide formats, storage, access and retention before implementation. |
| Interviews | PARTIAL | Stage.INTERVIEW in backend/prisma/schema.prisma:21–26; application stage workflow in backend/src/applications. | Stage transition PASS; no scheduling, calendar or interview model/route identified. |
| Notifications | MISSING | No notification model or endpoint in the inspected schema/controller inventory. | No notification test identified. Email provider and delivery rules undecided. |
| Analytics | PARTIAL | backend/src/metrics/metrics.service.ts:10–19 and metrics.controller.ts:5–8; GET /orgs/:orgId/metrics; counts by stage and published jobs. | Basic counts exist; no dedicated analytics model, time series or analytics test identified. |
| Privacy / data lifecycle | PARTIAL | Organization membership management in orgs.controller.ts:18–29; audit events in schema:138. | No account export, erasure or retention workflow identified in inspected routes/models. Policy and legal requirements need owner review. |
| Deployment | PARTIAL | docs/DEPLOYMENT.md, Compose configuration; config validation PASS. | No staging or production deployment, build, backup or restore run in this stage. Host and operations ownership undecided. |
| CI | IMPLEMENTED NOT VERIFIED | .github/workflows/ci.yml:17–60; .github/dependabot.yml:3–19; backend and frontend package-lock.json. | Workflow declares install, validation, typecheck, test and build steps; CI execution and npm ci synchronization NOT TESTED. |

## Requested questions

| Item | Result | Evidence / limit |
|---|---|---|
| a. Platform admin with no memberships applying | BLOCKED | Security-focused authorization review was not performed. No conclusion about this case. |
| b. Trust proxy | BLOCKED | Security configuration review was not performed. |
| c. Seed production behavior | BLOCKED | Seed credential and environment guard review was not performed; no seed was run. |
| d. Security headers | BLOCKED | Security header and policy review was not performed. |
| e. Unbounded lists, N+1 and indexes | BLOCKED | Data-access security and query review was not performed. UI board paging is visible at frontend/components/JobBoard.tsx:8–39; this does not establish server bounds or query performance. |
| f. Tracked secrets | BLOCKED | No secret discovery or secret-content scan was performed. No secret values are included here. |
| g. Historical API report | PASS | Counting table result cells in docs/qa/api-e2e-report.md yielded 224 PASS, 0 FAIL, 0 BLOCKED. Secret-content review was not performed. This is a historical artifact, not a run in this stage. |
| h. CI and locks | PARTIAL | git log showed both lock paths in a3b183b. CI declares npm ci at lines 21 and 40, typechecks at 24 and 41, tests at 25, builds at 26 and 42. Dependabot covers backend/frontend npm, Actions and Docker. Lock synchronization and actual CI execution NOT TESTED; no install was run. |
| i. Possibly unused files | PARTIAL | In the inspected frontend paths, Nav.tsx imports useMe.ts; app/layout.tsx:3–5 instead imports SessionProvider and AppFrame. Nav/useMe are candidates for further reference checking, not proven safe to remove. No files removed. |
| j. Documentation contradictions | PARTIAL | See the comparison below; historical browser and CI claims were not independently reproduced. |

## Claimed versus verified

| Claim | Current evidence | Result |
|---|---|---|
| docs/STATUS.md:12 describes profile pickers as untested in a browser | Profile page imports and renders Typeahead and TagPicker (frontend/app/profile/page.tsx:12–13, 53–68). Both typechecks passed; no browser run here. | PARTIAL |
| docs/STATUS.md:26 says API script not yet run | A historical docs/qa/api-e2e-report.md contains 224 PASS cells. It does not prove current behavior or that the present script was run. | PARTIAL |
| docs/STATUS.md:38 calls interviews not built | Stage.INTERVIEW exists in schema:21–26 and the stage-machine test passed. No scheduling model/route was identified; distinguish stage tracking from interview scheduling. | PARTIAL |
| docs/DEPLOYMENT.md:1–3 describes a plan, not a deployment | Compose config passed; no deployment was attempted. | PASS |

## Prioritized product gaps

### P0 — release decision

No P0 product defect was established by these limited checks. Production sign-off remains BLOCKED pending the owner's independent review, a successful full validation run and a staging decision. The security questions above are outside this audit's completed scope.

### P1 — dashboard counts at scale

frontend/app/dashboard/page.tsx:14–16 requests 50 applications and counts stages from the returned items; lines 26–29 show these beside the total. With more than 50 applications, the stage cards can undercount. This is a source-based finding, not a reproduced browser failure. Smallest proposed clarification, not applied:

~~~diff
--- a/frontend/app/dashboard/page.tsx
+++ b/frontend/app/dashboard/page.tsx
@@
           </div>
+          {apps.data.total > items.length && (
+            <p>Stage counts cover only the {items.length} loaded applications.</p>
+          )}
           <Card title="Recent applications" className="mt-6" action={<Link href="/me/applications" className="text-sm text-brand hover:underline">See all</Link>}>
~~~

For exact totals, a later change can return aggregate stage counts from the API. Verify with more than 50 applications in an isolated test environment.

### P1 — product scope and operations

Resume storage, interview scheduling and notifications are not represented by dedicated models/routes in the inspected inventory. Decide whether the first release needs them. Deployment documentation is a plan; staging, restore and production builds were not verified in this stage. Smallest next step: record owner decisions before implementation.

### P2 — documentation and cleanup

Refresh status claims after a new verification run; distinguish interview stages from scheduling and historical QA output from current results. Confirm references before removing any legacy navigation component. No cleanup is applied here.

Small documentation correction, not applied:

~~~diff
--- a/docs/STATUS.md
+++ b/docs/STATUS.md
@@
-| Resume upload, interviews, notifications, password reset, email invitations | Not built (deferred) | `docs/LIMITATIONS.md` |
+| Resume upload, interview scheduling, notifications, password reset, email invitations | Not built (deferred); interview stage tracking exists | `docs/LIMITATIONS.md` |
~~~

## Owner decisions needed

1. Is this a commercial service or a portfolio demonstration? Define the first release audience.
2. Which host, region, budget and operations owner are approved?
3. Which email provider and sender identity should be used?
4. Where should resumes be stored, and which file types and sizes are supported?
5. Can candidates withdraw, until which stages, and can they reapply?
6. What retention, export and deletion rules apply to applications, profiles and audit records?
7. Can a closed vacancy be reopened or deleted, and what happens to existing applications?

## Phased roadmap

| Release | Scope and exit condition |
|---|---|
| R1.0 ship | Freeze the existing MVP; resolve owner decisions, obtain outstanding reviews, run the full approved validation and staging checks, then decide release. No deployment in Stage 1. |
| R1.0b public pages | Add agreed informational pages and navigation if required; verify responsive content and links. |
| R1.1 candidate | Define withdrawal and retention; add resume handling only after storage decisions. Fix dashboard count accuracy and verify larger lists. |
| R1.2 recruiter | Verify pipeline paging and vacancy reopen/close rules; test larger datasets and concurrent changes. |
| R1.3 interviews | Add scheduling and lifecycle only if approved; test time zones and cancellations. |
| R1.4 notifications | Select provider and delivery preferences; add delivery tracking and failure handling. |
| R1.5 analytics | Extend current stage totals with agreed time-based measures and verify against known data. |
| Optional later | Integrations, exports, reporting and additional accessibility review as product needs warrant. |
