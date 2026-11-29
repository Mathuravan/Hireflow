# Verification log (fill with REAL pasted output)
| Check | Command | Result (paste) | Date |
|---|---|---|---|
| Backend install | `cd backend && npm install` | _not run_ | |
| Prisma migration | `npx prisma migrate dev --name init` | _not run_ | |
| Backend typecheck | `npm run typecheck` | _not run_ | |
| Backend tests | `npm test` | 3 suites, 19 tests passed (raw output below) | 2026-11-29 |
| Security test fails when scope removed | see README | insecure: Test Suites: 1 failed, 2 passed, 3 total; Tests:       1 failed, 18 passed, 19 total; restored: Test Suites: 3 passed, 3 total; Tests:       19 passed, 19 total (full output below) | 2026-11-29 |
| Frontend typecheck/build | `npm run typecheck && npm run build` | _not run_ | |
| Smoke test via curl | see README | _not run_ | |
| Docker compose up | `docker compose up --build` | _not run_ | |

## Security verification: cross-tenant (IDOR) test fails without tenant scope

- File and method: backend/src/applications/applications.service.ts, ApplicationsService.changeStage.
- BEFORE (secure): where: { id: applicationId, job: { organizationId: m.organizationId } },
- AFTER (temporary insecure change): where: { id: applicationId },
- Why tested: prove the cross-tenant regression test detects removal of tenant scoping; a passing test suite must fail when the protection is removed.
- HASH_BEFORE: D7E528EC998B78D822F4549D884F38DD89E2044A97FDC8D88D2D64124384BFA5
- HASH_AFTER: D7E528EC998B78D822F4549D884F38DD89E2044A97FDC8D88D2D64124384BFA5
- Restored: the source file was copied back from the backup; hashes match.
- Limitation: these are unit tests with a mocked database. HTTP-level 403/404 checks still need to be run against the live API.

### Step 3 raw output (insecure code)
```text

> hireflow-backend@0.1.0 test
> jest

PASS test/stage-machine.spec.ts (6.331 s)
FAIL test/security.spec.ts (9.721 s)
  ● Scenario 2: cross-tenant application update (Org A recruiter vs Org B application) › 404 when the recruiter uses their OWN org in the URL but an Org B application id (IDOR attempt)

    expect(received).rejects.toBeInstanceOf(expected)

    Expected constructor: NotFoundException
    Received constructor: TypeError

      41 |
      42 |     await expect(apps.changeStage(RECRUITER_A, ORG_A, APP_IN_B, { toStage: Stage.SCREENING, expectedVersion: 0 }))
    > 43 |       .rejects.toBeInstanceOf(NotFoundException);
         |                ^
      44 |
      45 |     // The query MUST have been scoped by the org from the membership row (A), proving no request-supplied tenant is trusted.
      46 |     expect(prisma.application.findFirst).toHaveBeenCalledWith({ where: { id: APP_IN_B, job: { organizationId: ORG_A } } });

      at Object.toBeInstanceOf (node_modules/expect/build/index.js:218:22)
      at Object.<anonymous> (test/security.spec.ts:43:16)

PASS test/auth.spec.ts (10.292 s)

Test Suites: 1 failed, 2 passed, 3 total
Tests:       1 failed, 18 passed, 19 total
Snapshots:   0 total
Time:        15.013 s
Ran all test suites.

```

### Step 5 raw output (restored code)

```text

> hireflow-backend@0.1.0 test
> jest

PASS test/stage-machine.spec.ts (6.36 s)
PASS test/security.spec.ts (7.366 s)
PASS test/auth.spec.ts (9.308 s)

Test Suites: 3 passed, 3 total
Tests:       19 passed, 19 total
Snapshots:   0 total
Time:        14.145 s
Ran all test suites.

```
