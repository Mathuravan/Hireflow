# Interview prep (answer in your own words; point to code)
**Q1. Why is Membership a separate table?** A user is a global identity who can belong to several organizations with a different role in each. Putting `organizationId`/`role` on User would force one org per user and make role changes and multi-tenancy awkward. Membership has `UNIQUE(userId, organizationId)`. Evidence: `schema.prisma`, `org-access.service.ts`. Trade-off: one extra lookup per org request. Limitation: no role-change endpoint yet.

**Q2. How do you prevent IDOR?** (1) Authority comes from the caller's Membership row, not the URL. (2) Every org query is scoped by `membership.organizationId`, so another tenant's id returns 404. (3) Candidate queries filter by `candidateId = authenticated user`. (4) UUID ids plus validation, and `forbidNonWhitelisted` rejects client-sent tenant fields. Evidence: `test/security.spec.ts` Scenario 2 asserts the scoped `where`. Limitation: mocked-DB tests; add real-Postgres tests.

**Q3. How do you stop duplicate applications and racing stage updates?** DB `UNIQUE(candidateId, jobId)` mapped from P2002 to 409; stage updates use a `version` check in `updateMany` inside one transaction with history and audit rows.

**Q4. Why cookies instead of localStorage tokens?** httpOnly cookies cannot be read by injected scripts; the cost is CSRF considerations (SameSite=Lax, CORS allow-list).

Practice: ask yourself one question at a time, answer aloud, then find the file and line that proves each claim.
