import { ConflictException, ForbiddenException, Injectable, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { JobStatus, OrgRole, Prisma, Stage } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { OrgAccessService } from '../common/org-access.service';
import { AuditService } from '../common/audit.service';
import { PageQuery } from '../common/pagination';
import { ChangeStageDto, OrgApplicationsQuery } from './dto/applications.dto';
import { canTransition } from './stage-machine';

const WRITERS: OrgRole[] = [OrgRole.ADMIN, OrgRole.RECRUITER];

@Injectable()
export class ApplicationsService {
  constructor(
    private prisma: PrismaService,
    private access: OrgAccessService,
    private audit: AuditService,
  ) {}

  /** Candidate applies. Eligibility and insertion share a serializable transaction. */
  async apply(candidateId: string, jobId: string) {
    const job = await this.prisma.job.findFirst({
      where: { id: jobId, status: JobStatus.PUBLISHED },
    });

    if (!job) throw new NotFoundException('Job not found');

    try {
      return await this.prisma.$transaction(async (tx) => {
        // Registration defines candidate accounts as users without organization memberships.
        // Check inside the transaction so a concurrent role assignment cannot race application creation.
        const memberships = await tx.membership.count({ where: { userId: candidateId } });
        const account = await tx.user.findUnique({ where: { id: candidateId }, select: { isPlatformAdmin: true } });
        if (memberships > 0 || account?.isPlatformAdmin) throw new ForbiddenException('Only candidate accounts may apply');

        const app = await tx.application.create({
          data: { jobId, candidateId },
        });

        await tx.applicationStageHistory.create({
          data: {
            applicationId: app.id,
            actorId: candidateId,
            fromStage: null,
            toStage: Stage.SUBMITTED,
          },
        });

        await this.audit.record(tx, {
          organizationId: job.organizationId,
          actorId: candidateId,
          action: 'application.submitted',
          entityType: 'Application',
          entityId: app.id,
        });

        return app;
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2002'
      ) {
        throw new ConflictException('You have already applied to this job');
      }
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2034') {
        throw new ConflictException('Account permissions changed; please retry');
      }
      throw e;
    }
  }

  /** Candidate sees ONLY rows where candidateId = authenticated user. */
  async listMine(candidateId: string, q: PageQuery) {
    const where = { candidateId };

    const [total, items] = await this.prisma.$transaction([
      this.prisma.application.count({ where }),
      this.prisma.application.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
        include: {
          job: {
            select: {
              id: true,
              title: true,
              location: true,
              organization: { select: { name: true } },
            },
          },
          history: {
            orderBy: { createdAt: 'asc' },
            select: { fromStage: true, toStage: true, createdAt: true },
          },
        },
      }),
    ]);

    return { items, page: q.page, pageSize: q.pageSize, total };
  }

  async listForOrg(userId: string, orgId: string, q: OrgApplicationsQuery) {
    const m = await this.access.requireRole(userId, orgId, WRITERS);

    const where: Prisma.ApplicationWhereInput = {
      job: { organizationId: m.organizationId },
      ...(q.stage && { stage: q.stage }),
      ...(q.jobId && { jobId: q.jobId }),
    };

    const [total, items] = await this.prisma.$transaction([
      this.prisma.application.count({ where }),
      this.prisma.application.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
        include: {
          job: { select: { id: true, title: true } },
          candidate: { select: { id: true, name: true, email: true } },
        },
      }),
    ]);

    return { items, page: q.page, pageSize: q.pageSize, total };
  }

  /**
   * Stage change = version check + state machine check + optimistic-lock update
   * + history row + audit event, all in ONE transaction.
   */
  async changeStage(
    userId: string,
    orgId: string,
    applicationId: string,
    dto: ChangeStageDto,
  ) {
    const m = await this.access.requireRole(userId, orgId, WRITERS);

    return this.prisma.$transaction(async (tx) => {
      // Scope by organizationId taken from the membership row, never from the request.
      const app = await tx.application.findFirst({
        where: {
          id: applicationId,
          job: { organizationId: m.organizationId },
        },
      });

      if (!app) {
        throw new NotFoundException('Application not found');
      }

      // Reject stale requests before checking whether their transition is valid.
      if (app.version !== dto.expectedVersion) {
        throw new ConflictException(
          'Application was modified by someone else; reload and retry',
        );
      }

      // Validate the requested workflow transition.
      if (!canTransition(app.stage, dto.toStage)) {
        throw new UnprocessableEntityException(
          `Cannot move from ${app.stage} to ${dto.toStage}`,
        );
      }

      // Keep the conditional update as the final concurrency safeguard.
      const res = await tx.application.updateMany({
        where: {
          id: app.id,
          version: dto.expectedVersion,
          stage: app.stage,
        },
        data: {
          stage: dto.toStage,
          version: { increment: 1 },
        },
      });
      if (res.count !== 1) throw new ConflictException('Application was modified by someone else; reload and retry');

      await tx.applicationStageHistory.create({ data: { applicationId: app.id, actorId: userId, fromStage: app.stage, toStage: dto.toStage } });
      await this.audit.record(tx, {
        organizationId: m.organizationId, actorId: userId, action: 'application.stage_changed',
        entityType: 'Application', entityId: app.id, metadata: { from: app.stage, to: dto.toStage },
      });
      return { id: app.id, stage: dto.toStage, version: dto.expectedVersion + 1 };
    });
  }
}
