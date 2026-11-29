# Requirements and release plan

## Problem
Small teams track applications in spreadsheets and inboxes: no single source of truth, no audit trail, and no
control over who sees which candidate. HireFlow gives candidates, recruiters and company admins one
permission-aware workflow.

## Roles
Candidate (a user with no memberships) · Recruiter and Admin (memberships with a role inside an organization; one user may belong to several).

## Releases (vertical slices)
| Release | Demoable outcome | Est. (solo learner) |
|---|---|---|
| R1 | Candidate registers, logs in, browses/filter/paginates published jobs, applies once, sees own applications | 8-12 days incl. skeleton |
| R2 | Recruiter creates/edits/publishes/closes jobs for own org, views applicants, moves stages with history + audit | 8-10 days |
| R3 | Admin members/audit, metrics, rate limiting, deployment, docs. Resume upload is a **stretch** (see LIMITATIONS) | 7-10 days |

Estimates are planning guesses, not measurements.

## R1 user stories and testable backlog
| ID | Story | Acceptance criteria (testable) |
|---|---|---|
| R1-1 | Skeleton | `docker compose up -d db`, API starts, `GET /health` = 200, CI runs typecheck + tests |
| R1-2 | As a candidate I register | Valid input -> 201 + httpOnly cookie, no `passwordHash` in body; duplicate email -> 409; password < 10 chars -> 400; unknown JSON fields -> 400 |
| R1-3 | I log in/out | Wrong password and unknown email give identical 401; logout makes the old cookie unusable (401) |
| R1-4 | I browse jobs | `GET /jobs` returns only PUBLISHED; filters q/location/type; page + pageSize<=50; total correct |
| R1-5 | I apply | Published job -> 201 and history row SUBMITTED; second apply -> 409; draft/closed -> 404; anonymous -> 401 |
| R1-6 | I see my applications | `GET /me/applications` returns only my rows; another user's id never appears |
| R1-7 | Frontend | Board is keyboard-usable, shows loading/empty/error states, retry works, typecheck passes |

## Dependencies and sequence
Schema -> auth -> jobs read -> apply -> my applications -> board UI -> auth UI -> integration check. Auth precedes apply; schema precedes everything.

## Risks
| Risk | Mitigation |
|---|---|
| Cross-tenant leak | One `OrgAccessService`; scoped queries; negative tests |
| Duplicate / racing applies | DB unique constraint, not app-level check |
| Scope creep | Interviews, notifications, Redis deferred |
| Token theft | httpOnly cookie, tokenVersion revocation, short secrets rejected at boot |
| Unverified code | Verification status in README; nothing claimed as tested |
