import { OrgRole, Stage } from '@prisma/client';

/** Minimal in-memory stand-in for PrismaService; $transaction runs the callback against the same mock. */
export function makePrismaMock() {
  const m: any = {
    membership: { findUnique: jest.fn(), count: jest.fn().mockResolvedValue(0) },
    job: { findFirst: jest.fn(), create: jest.fn(), update: jest.fn(), updateMany: jest.fn() },
    application: { findFirst: jest.fn(), create: jest.fn(), updateMany: jest.fn() },
    applicationStageHistory: { create: jest.fn() },
    auditEvent: { create: jest.fn() },
    user: { findUnique: jest.fn() },
  };
  m.$transaction = jest.fn(async (arg: any) => (typeof arg === 'function' ? arg(m) : Promise.all(arg)));
  return m;
}

export const ORG_A = '11111111-1111-4111-8111-111111111111';
export const ORG_B = '22222222-2222-4222-8222-222222222222';
export const RECRUITER_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
export const CANDIDATE = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
export const APP_IN_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

/** Memberships fixture: recruiter A belongs ONLY to org A; the candidate belongs to nothing. */
export function membershipLookup(m: any) {
  m.membership.findUnique.mockImplementation(async ({ where }: any) => {
    const { userId, organizationId } = where.userId_organizationId;
    if (userId === RECRUITER_A && organizationId === ORG_A) return { id: 'm1', userId, organizationId, role: OrgRole.RECRUITER };
    return null;
  });
}
export const appInOrgB = { id: APP_IN_B, stage: Stage.SUBMITTED, version: 0, job: { organizationId: ORG_B } };
