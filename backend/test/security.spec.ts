import { ConflictException, ForbiddenException, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { Prisma, Stage } from '@prisma/client';
import { OrgAccessService } from '../src/common/org-access.service';
import { AuditService } from '../src/common/audit.service';
import { JobsService } from '../src/jobs/jobs.service';
import { ApplicationsService } from '../src/applications/applications.service';
import { APP_IN_B, CANDIDATE, ORG_A, ORG_B, RECRUITER_A, makePrismaMock, membershipLookup } from './helpers';

function setup() {
  const prisma = makePrismaMock();
  membershipLookup(prisma);
  const access = new OrgAccessService(prisma);
  const audit = new AuditService();
  return { prisma, jobs: new JobsService(prisma, access, audit), apps: new ApplicationsService(prisma, access, audit) };
}

describe('Scenario 1: candidate cannot create jobs (POST /orgs/:id/jobs -> 403)', () => {
  it('rejects a user with no membership and writes nothing', async () => {
    const { prisma, jobs } = setup();
    await expect(
      jobs.create(CANDIDATE, ORG_A, { title: 'Hacked role', description: 'should never be stored', location: 'Anywhere' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.job.create).not.toHaveBeenCalled();
    expect(prisma.auditEvent.create).not.toHaveBeenCalled();
  });
});

describe('Scenario 2: cross-tenant application update (Org A recruiter vs Org B application)', () => {
  it('403 when the recruiter targets Org B in the URL (no membership there)', async () => {
    const { prisma, apps } = setup();
    await expect(apps.changeStage(RECRUITER_A, ORG_B, APP_IN_B, { toStage: Stage.SCREENING, expectedVersion: 0 }))
      .rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.application.updateMany).not.toHaveBeenCalled();
  });

  it('404 when the recruiter uses their OWN org in the URL but an Org B application id (IDOR attempt)', async () => {
    const { prisma, apps } = setup();
    // Realistic DB behaviour: the application exists, but only inside Org B.
    prisma.application.findFirst.mockImplementation(async ({ where }: any) =>
      where.job.organizationId === ORG_B && where.id === APP_IN_B ? { id: APP_IN_B, stage: Stage.SUBMITTED, version: 0 } : null);

    await expect(apps.changeStage(RECRUITER_A, ORG_A, APP_IN_B, { toStage: Stage.SCREENING, expectedVersion: 0 }))
      .rejects.toBeInstanceOf(NotFoundException);

    // The query MUST have been scoped by the org from the membership row (A), proving no request-supplied tenant is trusted.
    expect(prisma.application.findFirst).toHaveBeenCalledWith({ where: { id: APP_IN_B, job: { organizationId: ORG_A } } });
    expect(prisma.application.updateMany).not.toHaveBeenCalled();
    expect(prisma.applicationStageHistory.create).not.toHaveBeenCalled();
  });
});

describe('Stage changes', () => {
  const ownApp = { id: APP_IN_B, stage: Stage.SUBMITTED, version: 3 };

  it('rejects invalid transitions (SUBMITTED -> OFFER) with 422', async () => {
    const { prisma, apps } = setup();
    prisma.application.findFirst.mockResolvedValue(ownApp);
    await expect(apps.changeStage(RECRUITER_A, ORG_A, APP_IN_B, { toStage: Stage.OFFER, expectedVersion: 3 }))
      .rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(prisma.application.updateMany).not.toHaveBeenCalled();
  });

  it('returns 409 when the version is stale (concurrent update lost the race)', async () => {
    const { prisma, apps } = setup();
    prisma.application.findFirst.mockResolvedValue(ownApp);
    prisma.application.updateMany.mockResolvedValue({ count: 0 });
    await expect(apps.changeStage(RECRUITER_A, ORG_A, APP_IN_B, { toStage: Stage.SCREENING, expectedVersion: 2 }))
      .rejects.toBeInstanceOf(ConflictException);
    expect(prisma.applicationStageHistory.create).not.toHaveBeenCalled(); // no orphan history
  });

  it('on success writes history + audit with the actor and previous stage', async () => {
    const { prisma, apps } = setup();
    prisma.application.findFirst.mockResolvedValue(ownApp);
    prisma.application.updateMany.mockResolvedValue({ count: 1 });
    const out = await apps.changeStage(RECRUITER_A, ORG_A, APP_IN_B, { toStage: Stage.SCREENING, expectedVersion: 3 });
    expect(out).toEqual({ id: APP_IN_B, stage: Stage.SCREENING, version: 4 });
    expect(prisma.applicationStageHistory.create).toHaveBeenCalledWith({
      data: { applicationId: APP_IN_B, actorId: RECRUITER_A, fromStage: Stage.SUBMITTED, toStage: Stage.SCREENING },
    });
    expect(prisma.auditEvent.create).toHaveBeenCalledTimes(1);
  });
});

describe('Duplicate applications', () => {
  it('rejects an organization member before looking up or writing an application', async () => {
    const { prisma, apps } = setup();
    prisma.membership.count.mockResolvedValue(1);
    prisma.job.findFirst.mockResolvedValue({ id: 'j1', organizationId: ORG_A });

    await expect(apps.apply(RECRUITER_A, 'j1')).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.membership.count).toHaveBeenCalledWith({ where: { userId: RECRUITER_A } });
    expect(prisma.application.create).not.toHaveBeenCalled();
    expect(prisma.applicationStageHistory.create).not.toHaveBeenCalled();
    expect(prisma.auditEvent.create).not.toHaveBeenCalled();
  });

  it('maps the DB unique violation (P2002) to 409', async () => {
    const { prisma, apps } = setup();
    prisma.job.findFirst.mockResolvedValue({ id: 'j1', organizationId: ORG_A });
    prisma.application.create.mockRejectedValue(new Prisma.PrismaClientKnownRequestError('dup', { code: 'P2002', clientVersion: 'test' }));
    await expect(apps.apply(CANDIDATE, 'j1')).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.applicationStageHistory.create).not.toHaveBeenCalled();
  });

  it('404 when the job is not published (draft/closed jobs are invisible)', async () => {
    const { prisma, apps } = setup();
    prisma.job.findFirst.mockResolvedValue(null);
    await expect(apps.apply(CANDIDATE, 'draft')).rejects.toBeInstanceOf(NotFoundException);
  });
});
