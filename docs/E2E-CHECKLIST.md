# HireFlow end-to-end role verification

Fill the **Result** column with PASS, FAIL or SKIP and a short note. Mark PASS only for what you actually saw.
Site: http://localhost:3000 (always `localhost`, not `127.0.0.1`). Demo password: `DemoPassw0rd!`.
Use a private/incognito window for the "not logged in" checks. If something fails, press F12, open **Console**, and copy the red error text only (never cookie values).

## 0. Preparation (do once)

1. Containers up: `docker compose ps` shows api, db (healthy) and web. Web must be built AFTER your latest frontend edits (`docker compose up --build -d web`).
2. Register three QA users at `/register` (password 10+ characters). Use any emails you like, for example:
   - `qa-candidate@demo.test` (stays a plain candidate)
   - `qa-orgadmin@demo.test` (will become an organization ADMIN only)
   - `qa-multi@demo.test` (will belong to two organizations)
3. Log in as `admin@acme.test`, open **Platform → Organizations → Assign a user to an organization**:
   - `qa-orgadmin@demo.test` → Acme Corp → Admin
   - `qa-multi@demo.test` → Acme Corp → Recruiter
   - `qa-multi@demo.test` → Globex Inc → Recruiter
4. Log in as `qa-candidate@demo.test` once and apply to an Acme job (needed for the recruiter pipeline tests).

## A. Candidate (`qa-candidate@demo.test`)

| # | Action | Expected | Result |
|---|---|---|---|
| A1 | Register a fresh account | Lands on `/dashboard`; name in the top bar; sidebar shows only **My account** | |
| A2 | Open `/` | Only published jobs are listed; searching "Designer" filters; paging works when more than 6 jobs | |
| A3 | Click a job title | `/jobs/<id>` shows title, company, location, description and an Apply button | |
| A4 | Click Apply | Green "Application submitted" message | |
| A5 | Apply to the same job again | Error message saying you already applied | |
| A6 | Open **My applications** | The application shows status "submitted" and its history | |
| A7 | Open **Dashboard** | "Total applications" and "Under review" count it | |
| A8 | Open **Profile**, fill headline and skills, Save | Green "Profile saved." message; values still there after F5 | |
| A9 | Type `/recruiter`, `/admin`, `/platform` in the address bar | Each shows "You don't have access" (or "Choose an organization"), never real data | |
| A10 | Log out, then open `/dashboard` | Redirected to `/login` | |
| A11 | Logged out, open `/` and click Apply | Redirected to `/login` | |

## B. Recruiter (`recruiter@acme.test`, then `recruiter@globex.test`)

| # | Action | Expected | Result |
|---|---|---|---|
| B1 | Log in as `recruiter@acme.test` | Lands on `/dashboard`; sidebar has **Recruiting** but NO Organization admin and NO Platform | |
| B2 | **Recruiting → Overview** | Title "Acme Corp: recruiting overview"; "Active vacancies" equals the number of Published rows on Vacancies; "Total applicants" equals the sum of the stage list | |
| B3 | **Vacancies**: create a vacancy | Green "created as a draft" message; form clears; page scrolls to the list; new Draft row highlighted; still there after F5 | |
| B4 | Click **Edit** on a row near the bottom | Page jumps to the form; card title "Editing: ..."; fields loaded | |
| B5 | Change the title, **Save changes** | Green "updated" message; page jumps to the list; row highlighted; new title after F5 | |
| B6 | **Cancel edit** on another row | Card returns to "New vacancy" with empty fields | |
| B7 | **Publish** a draft | Badge becomes published; Overview "Active vacancies" goes up by one | |
| B8 | Private window, open `/` | The published vacancy appears on the public board | |
| B9 | **Unpublish** it, refresh the private window | It disappears from the board; its `/jobs/<id>` page shows an error, not the job | |
| B10 | **Close** a test vacancy | Confirmation dialog first; row shows "closed" with no buttons; not on the public board | |
| B11 | **Pipeline** | Applications grouped in 5 columns; with zero applications a "No applicants yet" message shows | |
| B12 | Move the QA candidate's application: Move to... → screening | Green message; card in the Screening column; still there after F5 | |
| B13 | Look at the "Move to..." list on a Screening card | Offers only Interview and Rejected (no skipping, no going back) | |
| B14 | Reject an application | Card moves to Rejected and has no menu any more | |
| B15 | Click a candidate name | `/recruiter/candidates/<id>` shows profile and stage history | |
| B16 | Two browser tabs: move the same application in both | The second move shows a conflict/error toast and the board reloads to the real state | |
| B17 | Log in as `recruiter@globex.test` | Sees only Globex vacancies and applicants; none of Acme's | |
| B18 | As either recruiter open `/admin` and `/platform` | "You don't have access" | |

## C. Organization admin (`qa-orgadmin@demo.test`, ADMIN only)

| # | Action | Expected | Result |
|---|---|---|---|
| C1 | Log in | Sidebar shows **Recruiting** and **Organization admin**, but NOT Platform | |
| C2 | **Organization admin → Overview** | Members, admins, vacancies and applicants counts; recent activity list | |
| C3 | **Members**: add `qa-candidate@demo.test` as Recruiter | Green message; appears in the table | |
| C4 | Add the same email again | Error toast: already a member | |
| C5 | Add an email with no account | Error toast: no registered user | |
| C6 | Change that member's role Recruiter → Admin → Recruiter | "Role updated." each time | |
| C7 | Remove that member (confirm the dialog) | Member disappears; their account still exists (check Platform → Users as admin@acme.test) | |
| C8 | Try to demote or remove the ONLY admin | Error toast: an organization must keep at least one admin | |
| C9 | **Settings**: rename the organization | Green message; the name in the top bar updates; a slug that already exists gives an error | |
| C10 | **Audit log** | Shows the actions you just did (member added, role changed, member removed, org updated) | |
| C11 | Open `/platform` | "You don't have access" | |

## D. Platform admin (`admin@acme.test`)

| # | Action | Expected | Result |
|---|---|---|---|
| D1 | Log in | Sidebar shows My account, Recruiting, Organization admin and **Platform** | |
| D2 | **Platform → Overview** | Totals for organizations, users, recruiters, org admins, candidates; recent activity | |
| D3 | **Organizations**: create one (name, slug, first admin email = a QA user) | Green message; appears in the list with 1 member | |
| D4 | Create another with the same slug | Error toast: slug already taken | |
| D5 | **Assign** an existing user to an organization | Green message; member count goes up | |
| D6 | Assign the same user again | Error toast: already a member | |
| D7 | **Users**: search by name and by email | Matching rows; paging works | |
| D8 | Open a user | Memberships listed; a plain candidate shows "No memberships" | |
| D9 | Log in as `qa-multi@demo.test` | The top bar shows an organization **dropdown** with a "Select an organization" prompt; pages say "Choose an organization" until you pick one | |
| D10 | Pick Acme, open Vacancies; switch to Globex | The list clears and reloads with Globex's vacancies; Acme's never show under Globex | |

## E. Cross-role and security spot checks

| # | Action | Expected | Result |
|---|---|---|---|
| E1 | Logged out, open `/dashboard`, `/recruiter`, `/admin`, `/platform` | Each redirects to `/login` | |
| E2 | Logged out, open `/` and a `/jobs/<id>` of a published job | Both work | |
| E3 | Re-run `docs/SMOKE-PHASE.md` | All checks PASS | |

## Known gaps (not failures)

Resume upload, interviews, notifications, email invitations, password reset, pagination beyond 50 applications on the pipeline, automated browser tests, GitHub Actions never run, npm audit findings not reviewed.

## Summary (fill in at the end)

| Role | Steps | PASS | FAIL | SKIP |
|---|---|---|---|---|
| Candidate | 11 | | | |
| Recruiter | 18 | | | |
| Organization admin | 11 | | | |
| Platform admin | 10 | | | |
| Cross-role | 3 | | | |
