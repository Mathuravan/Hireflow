# Applying the phase overlay (do this in order; stop and paste output if anything fails)

Nothing in this overlay has been run. Treat every expected result below as an expectation, not a result.

## 0. Preconditions
```powershell
cd C:\Users\Mathuravan\Documents\Career\hireflow
git status --short        # expect: no output (clean tree)
```

## 1. Unzip over the repo
```powershell
Expand-Archive -Path "$env:USERPROFILE\Downloads\hireflow-phase-overlay.zip" -DestinationPath . -Force
git status --short
```
Files that REPLACE yours (review with `git diff`, revert any with `git checkout -- <file>`):
`backend/prisma/schema.prisma`, `backend/src/orgs/orgs.controller.ts`, `frontend/app/layout.tsx`,
`frontend/app/recruiter/page.tsx`, `frontend/components/JobBoard.tsx`, `frontend/lib/types.ts`.
Everything else is new.

## 2. Four small manual edits
1. `backend/src/app.module.ts`: add `import { PlatformModule } from './platform/platform.module';` and add `PlatformModule` to the `imports` array.
2. `backend/src/auth/auth.service.ts`, in `me()`: add `isPlatformAdmin: user.isPlatformAdmin,` to the returned object, right after `...this.publicUser(user),`.
3. `backend/package.json`, in `scripts`: add `"grant-platform-admin": "ts-node prisma/grant-platform-admin.ts"`.
4. `frontend/components/AuthForm.tsx`: change `window.location.href = '/'` to `window.location.href = '/dashboard'`.

## 3. Backend stage
What the migration does (additive, existing rows unchanged): adds `User.isPlatformAdmin boolean default false` and creates the new `CandidateProfile` table.
```powershell
cd backend
npx prisma migrate dev --name platform_admin_and_profile
```
If Prisma offers to RESET the database, answer **no** and paste the message. Then:
```powershell
npm run typecheck
npm test            # expect 5 suites; 37 tests if all new tests pass (27 existing + 10 new)
npm run build
npm run grant-platform-admin -- admin@acme.test     # demo account becomes a platform admin
cd ..
docker compose up --build -d api
```

## 4. Backend smoke test (new routes)
See `docs/SMOKE-PHASE.md`, or ask for the script. Expected highlights: recruiter on `/admin/overview` is 403, platform admin is 200,
recruiter on `POST /orgs` is 403, a recruiter asking for a candidate who never applied to their org is 404.

## 5. Frontend stage
```powershell
cd frontend
npm run typecheck
npm run build
cd ..
docker compose up --build -d web
```

## 6. Browser checks (localhost:3000)
1. Candidate login lands on `/dashboard` with stat cards; `/profile` saves; clicking a job title opens `/jobs/<id>`.
2. Recruiter (`recruiter@acme.test`): sidebar shows Recruiting but not Organization admin or Platform; Overview, Vacancies (create, edit, publish, close with confirmation), Pipeline ("Move to…"), candidate detail.
3. `admin@acme.test`: also sees Organization admin and Platform; add a member, change a role, remove a member; try to demote the last admin (expect an error toast); Platform: users search, organizations list.
4. Add the same user to two organizations (Platform, Organizations, Assign), log in as that user: the switcher appears and asks you to choose; switching clears and reloads the data.

## 7. Commit in pieces (nothing is pushed until you say so)
Suggested: one commit for backend (schema, migration folder, platform module, guard, tests), one for frontend. Stage by file name and look at `git diff --cached --stat` first.
