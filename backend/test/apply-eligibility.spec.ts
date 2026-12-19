import { ForbiddenException } from '@nestjs/common';
import { ApplicationsService } from '../src/applications/applications.service';
import { AuditService } from '../src/common/audit.service';

const CANDIDATE = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const ORG = '11111111-1111-4111-8111-111111111111';

/** Self-contained mock: this spec does not depend on test/helpers.ts. */
function setup(opts: { memberships: number; isPlatformAdmin: boolean }) {
  const m: any = {
    job: { findFirst: jest.fn().mockResolvedValue({ id: 'j1', organizationId: ORG }) },
    membership: { count: jest.fn().mockResolvedValue(opts.memberships) },
    user: { findUnique: jest.fn().mockResolvedValue({ isPlatformAdmin: opts.isPlatformAdmin }) },
    application: { create: jest.fn().mockResolvedValue({ id: 'a1', stage: 'SUBMITTED', version: 0 }) },
    applicationStageHistory: { create: jest.fn() },
    auditEvent: { create: jest.fn() },
  };
  m.$transaction = jest.fn(async (fn: any) => fn(m)); // the isolation-level option is ignored by the mock
  return { m, svc: new ApplicationsService(m, {} as any, new AuditService()) };
}

describe('Apply eligibility: candidate accounts only', () => {
  it('rejects a platform admin who has no organization membership, and writes nothing', async () => {
    const { m, svc } = setup({ memberships: 0, isPlatformAdmin: true });

    await expect(svc.apply(CANDIDATE, 'j1')).rejects.toBeInstanceOf(ForbiddenException);

    expect(m.user.findUnique).toHaveBeenCalledWith({ where: { id: CANDIDATE }, select: { isPlatformAdmin: true } });
    expect(m.application.create).not.toHaveBeenCalled();
    expect(m.applicationStageHistory.create).not.toHaveBeenCalled();
    expect(m.auditEvent.create).not.toHaveBeenCalled();
  });

  it('still lets a plain candidate (no memberships, not a platform admin) apply', async () => {
    const { m, svc } = setup({ memberships: 0, isPlatformAdmin: false });

    const out = await svc.apply(CANDIDATE, 'j1');

    expect(out.id).toBe('a1');
    expect(m.application.create).toHaveBeenCalledTimes(1);
    expect(m.applicationStageHistory.create).toHaveBeenCalledTimes(1);
    expect(m.auditEvent.create).toHaveBeenCalledTimes(1);
  });
});
