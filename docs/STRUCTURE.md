# Project structure and upgrade plan

## Current structure

```
hireflow/
  backend/                    NestJS API
    prisma/                   schema.prisma, migrations/, seed.ts, grant-platform-admin.ts
    src/
      common/                 guards, org-access (tenant authorization), audit, pagination
      auth/  orgs/  jobs/  applications/  metrics/  platform/  prisma/
      app.module.ts  main.ts  health.controller.ts
    test/                     jest specs: security, orgs, platform, auth, stage-machine
  frontend/                   Next.js 14
    app/                      routes: public, dashboard, me, profile, recruiter/*, admin/*, platform/*
    components/
      shell/                  AppFrame, AppShell, Sidebar, Topbar, OrgSwitcher, PublicChrome
      ui/                     Button, Badge, Card, Table, Toast, ConfirmDialog, States, Typeahead, TagPicker
      recruiter/  admin/      feature components
    lib/                      api client, session (user + selected organization), useApi, types, catalog
  docs/                       requirements, architecture, status, checklists, reports
  scripts/                    verify.ps1
  .github/workflows/ci.yml    typecheck, tests, build (never run yet)
  docker-compose.yml  .env.example
```

## Upgrades, ranked by value for effort

| # | Upgrade | Why | Effort |
|---|---|---|---|
| 1 | `.gitattributes` and `.editorconfig` (included) | One line-ending style, removes the CRLF warnings and noisy diffs | minutes |
| 2 | `scripts/verify.ps1` (included) | One command re-runs typecheck, tests, builds, health and login checks | minutes |
| 3 | Prettier config committed to the repo | Your editor reformats files on save; a shared config stops formatting-only diffs | 15 min |
| 4 | Move QA documents under `docs/qa/` (checklist, smoke, release report) | `docs/` is getting crowded | 15 min |
| 5 | Generate frontend types from the API's OpenAPI JSON (`npm run gen:types` already exists) | Removes hand-copied types that can drift | 1 to 2 hours |
| 6 | Integration tests against a real PostgreSQL (for example Testcontainers) | Current tests mock the database | half a day |
| 7 | Playwright end-to-end tests for the four role journeys | Replaces manual checklist runs | 1 day |
| 8 | Environment validation at startup for every variable (not only `JWT_SECRET`) | Fails fast on a bad deployment | 1 hour |
| 9 | Dependabot plus a scheduled `npm audit` job in CI | Keeps the 24 known findings from growing | 1 hour |
| 10 | Split `docker-compose.yml` into a dev file and a production file | Production needs no source mounts or demo seed | 1 hour |

Not recommended now: microservices, a monorepo tool, or a UI kit swap. They add risk without fixing a current problem.
