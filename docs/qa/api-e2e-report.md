# API end-to-end run 2026-12-17 18:51

API: http://localhost:4000

| Group | Check | Expected | Got | Result |
|---|---|---|---|---|
| Setup | register founder | 201 | 201 | PASS |
| Setup | register recruiter | 201 | 201 | PASS |
| Setup | register candidate A | 201 | 201 | PASS |
| Setup | register candidate B | 201 | 201 | PASS |
| Setup | demo platform admin login (admin@acme.test) | 200 | 200 | PASS |
| Setup | demo Acme recruiter login | 200 | 200 | PASS |
| Setup | demo Globex recruiter login | 200 | 200 | PASS |
| Setup | platform admin creates QA organization | 201 | 201 | PASS |
| Setup | platform admin creates second QA organization | 201 | 201 | PASS |
| Setup | platform admin assigns the recruiter | 201 | 201 | PASS |
| Setup | create vacancy 1 | 201 | 201 | PASS |
| Setup | create vacancy 2 | 201 | 201 | PASS |
| Setup | create vacancy 3 (stays draft) | 201 | 201 | PASS |
| Setup | create vacancy 4 (will be closed) | 201 | 201 | PASS |
| Setup | publish vacancy 1 | 200 | 200 | PASS |
| Setup | publish vacancy 2 | 200 | 200 | PASS |
| Setup | publish vacancy 4 | 200 | 200 | PASS |
| Setup | close vacancy 4 | 200 | 200 | PASS |
| G1 | anonymous can read the board | 200 | 200 | PASS |
| G1 | keyword finds exactly the 2 published QA jobs (draft and closed excluded) | 2 | 2 | PASS |
| G1 | keyword is case-insensitive | 1 | 1 | PASS |
| G1 | draft job is not listed | 0 | 0 | PASS |
| G1 | closed job is not listed | 0 | 0 | PASS |
| G1 | location filter Colombo | 1 | 1 | PASS |
| G1 | location filter Remote | 1 | 1 | PASS |
| G1 | location with no match | 0 | 0 | PASS |
| G1 | type filter CONTRACT | 1 | 1 | PASS |
| G1 | type filter FULL_TIME | 1 | 1 | PASS |
| G1 | type filter PART_TIME (draft only) finds none | 0 | 0 | PASS |
| G1 | combined keyword + location + type matches | 1 | 1 | PASS |
| G1 | combined filters with a wrong type match nothing | 0 | 0 | PASS |
| G1 | clearing the filters returns the full list | True | True | PASS |
| G1 | paging: page 1 has 1 item | 1 | 1 | PASS |
| G1 | paging: page 2 has 1 item | 1 | 1 | PASS |
| G1 | paging: page 1 and 2 differ | True | True | PASS |
| G1 | paging: page 3 is empty | 0 | 0 | PASS |
| G1 | paging: total stays 2 | 2 | 2 | PASS |
| G1 | page size over the limit is rejected | 400 | 400 | PASS |
| G1 | page 0 is rejected | 400 | 400 | PASS |
| G1 | unknown type value is rejected | 400 | 400 | PASS |
| G1 | detail of a published job | 200 | 200 | PASS |
| G1 | detail of a draft job is hidden | 404 | 404 | PASS |
| G1 | detail of a closed job is hidden | 404 | 404 | PASS |
| G1 | detail with a malformed id | 400 | 400 | PASS |
| G1 | board entries expose no internal fields | True | True | PASS |
| G2 | candidate session works | 200 | 200 | PASS |
| G2 | candidate has no organization memberships | 0 | 0 | PASS |
| G2 | /auth/me never returns a password hash | True | True | PASS |
| G2 | anonymous apply is refused | 401 | 401 | PASS |
| G2 | candidate A applies to vacancy 1 | 201 | 201 | PASS |
| G2 | duplicate application is refused | 409 | 409 | PASS |
| G2 | applying to a draft job is refused | 404 | 404 | PASS |
| G2 | applying to a closed job is refused | 404 | 404 | PASS |
| G2 | applying to an unknown job | 404 | 404 | PASS |
| G2 | applying with a malformed id | 400 | 400 | PASS |
| G2 | candidate B applies to vacancy 2 | 201 | 201 | PASS |
| G2 | candidate A sees exactly 1 application | 1 | 1 | PASS |
| G2 | it starts as SUBMITTED | SUBMITTED | SUBMITTED | PASS |
| G2 | candidate B sees only their own | 1 | 1 | PASS |
| G2 | candidate A's list never contains B's job | True | True | PASS |
| G2 | profile can be read (empty default is fine) | 200 | 200 | PASS |
| G2 | profile saves | 200 | 200 | PASS |
| G2 | profile persists: headline | Backend Developer | Backend Developer | PASS |
| G2 | profile persists: two skills | 2 | 2 | PASS |
| G2 | profile with an unknown field is refused | 400 | 400 | PASS |
| G2 | headline over 120 characters is refused | 400 | 400 | PASS |
| G2 | 31 skills are refused | 400 | 400 | PASS |
| G2 | anonymous profile read is refused | 401 | 401 | PASS |
| G2 | candidate cannot list organization vacancies | 403 | 403 | PASS |
| G2 | candidate cannot list organization applications | 403 | 403 | PASS |
| G2 | candidate cannot create a vacancy | 403 | 403 | PASS |
| G2 | candidate cannot read organization metrics | 403 | 403 | PASS |
| G2 | candidate cannot read another candidate's detail page | 403 | 403 | PASS |
| G3 | recruiter lists the organization vacancies | 200 | 200 | PASS |
| G3 | all 4 vacancies are listed (draft and closed included) | 4 | 4 | PASS |
| G3 | create a vacancy (starts as a draft) | 201 | 201 | PASS |
| G3 | new vacancy status is DRAFT | DRAFT | DRAFT | PASS |
| G3 | edit title | 200 | 200 | PASS |
| G3 | edit persists | E2E Lifecycle Role 68636 (edited) | E2E Lifecycle Role 68636 (edited) | PASS |
| G3 | a draft is not public yet | 2 | 2 | PASS |
| G3 | publish | 200 | 200 | PASS |
| G3 | published vacancy appears on the public board | 3 | 3 | PASS |
| G3 | unpublish | 200 | 200 | PASS |
| G3 | unpublished vacancy leaves the public board | 2 | 2 | PASS |
| G3 | unpublished vacancy's detail page is hidden | 404 | 404 | PASS |
| G3 | publish again | 200 | 200 | PASS |
| G3 | close | 200 | 200 | PASS |
| G3 | closed vacancy leaves the public board | 2 | 2 | PASS |
| G3 | a closed vacancy cannot be edited | 400 | 400 | PASS |
| G3 | vacancy with an unknown field is refused | 400 | 400 | PASS |
| G3 | recruiter sees both QA applications | 2 | 2 | PASS |
| G3 | row shows the right candidate | e2e-cand-a-68636@qa.test | e2e-cand-a-68636@qa.test | PASS |
| G3 | row shows the right vacancy | E2E Backend Developer 68636 | E2E Backend Developer 68636 | PASS |
| G3 | stage filter works | 1 | 1 | PASS |
| G3 | skipping a stage (SUBMITTED to OFFER) is refused | 422 | 422 | PASS |
| G3 | a stale version is refused | 409 | 409 | PASS |
| G3 | valid move to SCREENING | 200 | 200 | PASS |
| G3 | version increases by one | 1 | 1 | PASS |
| G3 | replaying the old version is refused | 409 | 409 | PASS |
| G3 | valid move to INTERVIEW | 200 | 200 | PASS |
| G3 | going backwards is refused | 422 | 422 | PASS |
| G3 | unknown stage value is refused | 400 | 400 | PASS |
| G3 | reject candidate B | 200 | 200 | PASS |
| G3 | REJECTED is final | 422 | 422 | PASS |
| G3 | candidate A sees 3 history entries | 3 | 3 | PASS |
| G3 | history ends at INTERVIEW | INTERVIEW | INTERVIEW | PASS |
| G3 | candidate B's application is REJECTED | REJECTED | REJECTED | PASS |
| G3 | recruiter opens candidate A detail | 200 | 200 | PASS |
| G3 | detail shows the profile skills | 2 | 2 | PASS |
| G3 | detail shows only this organization applications | 1 | 1 | PASS |
| G3 | a user who never applied here is not found | 404 | 404 | PASS |
| G3 | metrics: 2 applicants | 2 | 2 | PASS |
| G3 | metrics: 1 in INTERVIEW | 1 | 1 | PASS |
| G3 | metrics: 1 REJECTED | 1 | 1 | PASS |
| G3 | metrics: active vacancies = published ones (vacancies 1 and 2) | 2 | 2 | PASS |
| G4 | admin lists members | 2 | 2 | PASS |
| G4 | recruiter cannot list members | 403 | 403 | PASS |
| G4 | recruiter cannot add members | 403 | 403 | PASS |
| G4 | recruiter cannot edit the organization | 403 | 403 | PASS |
| G4 | recruiter cannot read the audit log | 403 | 403 | PASS |
| G4 | admin adds an existing user | 201 | 201 | PASS |
| G4 | adding the same user again is refused | 409 | 409 | PASS |
| G4 | adding an unknown email is refused | 404 | 404 | PASS |
| G4 | invalid role is refused | 400 | 400 | PASS |
| G4 | promote to ADMIN | 200 | 200 | PASS |
| G4 | demote back to RECRUITER | 200 | 200 | PASS |
| G4 | the only admin cannot be demoted | 409 | 409 | PASS |
| G4 | the only admin cannot be removed | 409 | 409 | PASS |
| G4 | a membership id from another organization is not found (IDOR) | 404 | 404 | PASS |
| G4 | remove a member | 204 | 204 | PASS |
| G4 | removed user still has an account | 200 | 200 | PASS |
| G4 | removed user has no memberships left | 0 | 0 | PASS |
| G4 | removed user's application is untouched | 1 | 1 | PASS |
| G4 | rename the organization | 200 | 200 | PASS |
| G4 | empty settings update is refused | 400 | 400 | PASS |
| G4 | unknown settings field is refused | 400 | 400 | PASS |
| G4 | a slug already used elsewhere is refused | 409 | 409 | PASS |
| G4 | admin reads the audit log | 200 | 200 | PASS |
| G4 | audit log contains org.created | True | True | PASS |
| G4 | audit log contains job.created | True | True | PASS |
| G4 | audit log contains member.added | True | True | PASS |
| G4 | audit log contains member.role_changed | True | True | PASS |
| G4 | audit log contains member.removed | True | True | PASS |
| G4 | audit log contains org.updated | True | True | PASS |
| G4 | audit log contains application.submitted | True | True | PASS |
| G4 | audit log contains application.stage_changed | True | True | PASS |
| G5 | overview loads | 200 | 200 | PASS |
| G5 | overview has numeric totals | True | True | PASS |
| G5 | overview has recent activity | True | True | PASS |
| G5 | organization list includes the QA organization | True | True | PASS |
| G5 | duplicate organization slug is refused | 409 | 409 | PASS |
| G5 | unknown first admin is refused | 404 | 404 | PASS |
| G5 | uppercase slug is refused | 400 | 400 | PASS |
| G5 | assigning an existing member again is refused | 409 | 409 | PASS |
| G5 | assigning to an unknown organization | 404 | 404 | PASS |
| G5 | assigning an unknown user | 404 | 404 | PASS |
| G5 | user search finds the 4 QA users | 4 | 4 | PASS |
| G5 | user search by exact email | 1 | 1 | PASS |
| G5 | user list exposes no password hash | True | True | PASS |
| G5 | user detail loads | 200 | 200 | PASS |
| G5 | candidate detail shows no memberships | 0 | 0 | PASS |
| G5 | candidate detail shows 1 application | 1 | 1 | PASS |
| G5 | user detail with a malformed id | 400 | 400 | PASS |
| G5 | user detail for an unknown user | 404 | 404 | PASS |
| G5 | platform admin flag is reported by /auth/me | True | True | PASS |
| G6 | anonymous /auth/me | 401 | 401 | PASS |
| G6 | anonymous /me/applications | 401 | 401 | PASS |
| G6 | anonymous /me/profile | 401 | 401 | PASS |
| G6 | anonymous /orgs/c0b76e9e-ec16-4898-b941-81e24e4e0c2c/jobs | 401 | 401 | PASS |
| G6 | anonymous /orgs/c0b76e9e-ec16-4898-b941-81e24e4e0c2c/applications | 401 | 401 | PASS |
| G6 | anonymous /orgs/c0b76e9e-ec16-4898-b941-81e24e4e0c2c/members | 401 | 401 | PASS |
| G6 | anonymous /orgs/c0b76e9e-ec16-4898-b941-81e24e4e0c2c/audit | 401 | 401 | PASS |
| G6 | anonymous /orgs/c0b76e9e-ec16-4898-b941-81e24e4e0c2c/metrics | 401 | 401 | PASS |
| G6 | anonymous /admin/overview | 401 | 401 | PASS |
| G6 | anonymous /admin/users | 401 | 401 | PASS |
| G6 | anonymous POST /orgs | 401 | 401 | PASS |
| G6 | a forged session cookie is refused | 401 | 401 | PASS |
| G6 | a malformed session cookie is refused | 401 | 401 | PASS |
| G6 | public pages ignore a bad cookie | 200 | 200 | PASS |
| G6 | canda cannot read /admin/overview | 403 | 403 | PASS |
| G6 | canda cannot read /admin/users | 403 | 403 | PASS |
| G6 | recruiter cannot read /admin/overview | 403 | 403 | PASS |
| G6 | recruiter cannot read /admin/users | 403 | 403 | PASS |
| G6 | founder cannot read /admin/overview | 403 | 403 | PASS |
| G6 | founder cannot read /admin/users | 403 | 403 | PASS |
| G6 | recruiter cannot POST /orgs | 403 | 403 | PASS |
| G6 | organization admin cannot POST /orgs | 403 | 403 | PASS |
| G6 | candidate cannot POST /admin/orgs | 403 | 403 | PASS |
| G6 | recruiter cannot assign users platform-wide | 403 | 403 | PASS |
| G6 | nobody can promote themselves via registration | 400 | 400 | PASS |
| G7 | Globex recruiter: QA vacancies | 403 | 403 | PASS |
| G7 | Globex recruiter: QA applications | 403 | 403 | PASS |
| G7 | Globex recruiter: QA metrics | 403 | 403 | PASS |
| G7 | Globex recruiter: QA members | 403 | 403 | PASS |
| G7 | Globex recruiter: QA candidate detail | 403 | 403 | PASS |
| G7 | Globex recruiter: QA stage change with the QA org id | 403 | 403 | PASS |
| G7 | Globex recruiter: QA application id under their OWN org id | 404 | 404 | PASS |
| G7 | Globex recruiter: QA candidate id under their OWN org id | 404 | 404 | PASS |
| G7 | Globex recruiter: QA job id under their OWN org id | 404 | 404 | PASS |
| G7 | Globex vacancy list contains no QA vacancy | True | True | PASS |
| G7 | Globex applicant list contains no QA candidate | True | True | PASS |
| G7 | Acme recruiter: QA vacancies | 403 | 403 | PASS |
| G7 | Acme recruiter: QA candidate detail | 403 | 403 | PASS |
| G7 | QA recruiter: Acme vacancies | 403 | 403 | PASS |
| G7 | QA recruiter: Acme applications | 403 | 403 | PASS |
| G7 | QA organization admin: edit Acme | 403 | 403 | PASS |
| G7 | QA organization admin: Acme members | 403 | 403 | PASS |
| G7 | QA organization admin: Acme audit | 403 | 403 | PASS |
| G7 | Acme metrics are unchanged by all QA activity | 5 | 5 | PASS |
| G7 | QA metrics count only QA applications | 2 | 2 | PASS |
| G8 | wrong password | 401 | 401 | PASS |
| G8 | unknown email gives the same status | 401 | 401 | PASS |
| G8 | malformed email | 400 | 400 | PASS |
| G8 | registering an existing email | 409 | 409 | PASS |
| G8 | short password | 400 | 400 | PASS |
| G8 | login with the right password | 200 | 200 | PASS |
| G8 | second session works | 200 | 200 | PASS |
| G8 | logout | 204 | 204 | PASS |
| G8 | the logged-out cookie is refused | 401 | 401 | PASS |
| G8 | logout also revoked the other session of the same user | 401 | 401 | PASS |
| G8 | logging in again works | 200 | 200 | PASS |
| G9 | the web origin is allowed | True | True | PASS |
| G9 | credentials are allowed for it | True | True | PASS |
| G9 | a foreign origin gets no allow header | True | True | PASS |
