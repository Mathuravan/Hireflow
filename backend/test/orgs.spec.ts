import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { OrgRole } from '@prisma/client';
import { OrgAccessService } from '../src/common/org-access.service';
import { AuditService } from '../src/common/audit.service';
import { OrgsService } from '../src/orgs/orgs.service';
import { ORG_A, ORG_B } from './helpers';

const ADMIN = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const RECRUITER = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const TARGET = 'ffffffff-ffff-4fff-8fff-ffffffffffff';

function setup(adminCount = 2) {
  const m: any = {
    membership: { findUnique: jest.fn(), findFirst: jest.fn(), count: jest.fn(), update: jest.fn(), delete: jest.fn() },
    user: { delete: jest.fn(), findUnique: jest.fn() },
    auditEvent: { create: jest.fn() },
  };
  m.$transaction = jest.fn(async (fn: any) => fn(m));
  m.membership.findUnique.mockImplementation(async ({ where }: any) => {
    const { userId, organizationId } = where.userId_organizationId;
    if (organizationId !== ORG_A) return null;
    if (userId === ADMIN) return { id: 'ma', userId, organizationId, role: OrgRole.ADMIN };
    if (userId === RECRUITER) return { id: 'mr', userId, organizationId, role: OrgRole.RECRUITER };
    return null;
  });
  m.membership.count.mockResolvedValue(adminCount);
  return { m, svc: new OrgsService(m, new OrgAccessService(m), new AuditService()) };
}
const asMember = (role: OrgRole) => ({ id: TARGET, userId: 'u-target', organizationId: ORG_A, role });

describe('member management', () => {
  it('a RECRUITER cannot remove members (403) and nothing is deleted', async () => {
    const { m, svc } = setup();
    await expect(svc.removeMember(RECRUITER, ORG_A, TARGET)).rejects.toBeInstanceOf(ForbiddenException);
    expect(m.membership.delete).not.toHaveBeenCalled();
  });

  it('a non-member cannot manage Org A at all (403)', async () => {
    const { svc } = setup();
    await expect(svc.changeRole('00000000-0000-4000-8000-000000000000', ORG_A, TARGET, { role: OrgRole.ADMIN }))
      .rejects.toBeInstanceOf(ForbiddenException);
  });

  it('a membership id from another org is 404, and the lookup is scoped to the caller org', async () => {
    const { m, svc } = setup();
    m.membership.findFirst.mockImplementation(async ({ where }: any) =>
      where.organizationId === ORG_B ? asMember(OrgRole.RECRUITER) : null);
    await expect(svc.removeMember(ADMIN, ORG_A, TARGET)).rejects.toBeInstanceOf(NotFoundException);
    expect(m.membership.findFirst).toHaveBeenCalledWith({ where: { id: TARGET, organizationId: ORG_A } });
    expect(m.membership.delete).not.toHaveBeenCalled();
  });

  it('the last ADMIN cannot be removed (409)', async () => {
    const { m, svc } = setup(1);
    m.membership.findFirst.mockResolvedValue(asMember(OrgRole.ADMIN));
    await expect(svc.removeMember(ADMIN, ORG_A, TARGET)).rejects.toBeInstanceOf(ConflictException);
    expect(m.membership.delete).not.toHaveBeenCalled();
  });

  it('the last ADMIN cannot be demoted (409)', async () => {
    const { m, svc } = setup(1);
    m.membership.findFirst.mockResolvedValue(asMember(OrgRole.ADMIN));
    await expect(svc.changeRole(ADMIN, ORG_A, TARGET, { role: OrgRole.RECRUITER })).rejects.toBeInstanceOf(ConflictException);
    expect(m.membership.update).not.toHaveBeenCalled();
  });

  it('removing a member deletes ONLY the membership row, never the user, and writes an audit event', async () => {
    const { m, svc } = setup();
    m.membership.findFirst.mockResolvedValue(asMember(OrgRole.RECRUITER));
    await svc.removeMember(ADMIN, ORG_A, TARGET);
    expect(m.membership.delete).toHaveBeenCalledWith({ where: { id: TARGET } });
    expect(m.user.delete).not.toHaveBeenCalled();
    expect(m.auditEvent.create).toHaveBeenCalledTimes(1);
  });

  it('one of two ADMINs can be removed', async () => {
    const { m, svc } = setup(2);
    m.membership.findFirst.mockResolvedValue(asMember(OrgRole.ADMIN));
    await svc.removeMember(ADMIN, ORG_A, TARGET);
    expect(m.membership.delete).toHaveBeenCalledTimes(1);
  });

  it('promoting a recruiter to ADMIN updates the role', async () => {
    const { m, svc } = setup();
    m.membership.findFirst.mockResolvedValue(asMember(OrgRole.RECRUITER));
    m.membership.update.mockResolvedValue({ id: TARGET, role: OrgRole.ADMIN });
    const out = await svc.changeRole(ADMIN, ORG_A, TARGET, { role: OrgRole.ADMIN });
    expect(m.membership.update).toHaveBeenCalledWith({ where: { id: TARGET }, data: { role: OrgRole.ADMIN } });
    expect(out).toEqual({ id: TARGET, role: OrgRole.ADMIN });
  });
});