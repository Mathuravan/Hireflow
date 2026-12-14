# HireFlow phases: status

Status words: **BUILT, NOT YET VERIFIED** means code exists but nobody has pasted passing output for it yet.
Update this file with real results as you verify each phase.

| Phase | Scope | Status |
|---|---|---|
| 0 | Browser walkthrough, VERIFICATION.md, README, npm audit | 6 of 7 browser checks passed; screening move pending; audit not reviewed |
| 1 | App shell: sidebar, organization switcher, toasts, reusable UI components | BUILT, NOT YET VERIFIED |
| 2a | Organization API: edit org, change role, remove member, last-admin guard | VERIFIED over the real API |
| 2b | Organization admin pages: overview, members, settings, audit | BUILT, NOT YET VERIFIED |
| 3 | Platform admin: `isPlatformAdmin`, overview totals, organizations, users, org creation restricted | BUILT, NOT YET VERIFIED (needs a migration) |
| 4 | Candidate: job details page, dashboard, profile (`CandidateProfile`) | BUILT, NOT YET VERIFIED (needs the same migration) |
| 5 | Recruiter depth: candidate detail (tenant-scoped), pipeline board, vacancy edit | BUILT, NOT YET VERIFIED |
| 6 | Resume upload, interviews, notifications | NOT BUILT (see below) |
| 7 | GitHub Actions run, real-Postgres integration tests, Playwright end-to-end | NOT DONE |

## New API routes in this overlay
| Route | Who | Notes |
|---|---|---|
| `GET /admin/overview` | platform admin | totals + recent activity across all orgs |
| `GET /admin/orgs`, `POST /admin/orgs` | platform admin | create org with a named existing user as first ADMIN |
| `POST /admin/orgs/:orgId/members` | platform admin | assign an existing user to any org |
| `GET /admin/users?q=`, `GET /admin/users/:id` | platform admin | search and detail |
| `GET /me/profile`, `PUT /me/profile` | signed-in user | own profile only, id from the token |
| `GET /orgs/:orgId/candidates/:candidateId` | org ADMIN/RECRUITER | only if the candidate applied to that org; only that org's applications returned |
| `POST /orgs` | **platform admin only now** | behavior change; remove `@UseGuards(PlatformAdminGuard)` in `orgs.controller.ts` to revert |

## Frontend routes
Public: `/`, `/jobs/[id]`, `/login`, `/register`. Candidate: `/dashboard`, `/me/applications`, `/profile`.
Recruiter: `/recruiter`, `/recruiter/vacancies`, `/recruiter/pipeline`, `/recruiter/candidates/[id]`.
Org admin: `/admin`, `/admin/members`, `/admin/settings`, `/admin/audit`. Platform: `/platform`, `/platform/organizations`, `/platform/users`, `/platform/users/[id]`.

## Deliberately not built, and why
- **Resume upload / documents:** needs a storage decision (private bucket or disk volume), signed URLs, MIME and size checks, and ideally virus scanning through a queue and worker. Doing it half-way would be a privacy risk.
- **Interviews and notifications:** need scheduling, email or push providers, and a worker.
- **Drag and drop on the pipeline:** the select menu is keyboard-accessible; drag and drop can be added later on top of the same `move` function.
- **shadcn/ui, TanStack Query:** not installed. The overlay uses plain Tailwind components and a small `useApi` hook so there are no new dependencies to audit.
- **Dark mode, email invitations, password reset, refresh tokens.**

## Known limits
- Pipeline and candidate lists load the latest 50 applications (the API page size cap); pagination controls are not built yet.
- A candidate is still "a user with no memberships". An explicit account type would need a migration.
- The selected organization is remembered in `localStorage` (`hf_org`), validated against the user's memberships on every load. It is not a secret and not an authorization input.
