import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { JobStatus, OrgRole, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { OrgAccessService } from '../common/org-access.service';
import { AuditService } from '../common/audit.service';
import { CreateJobDto, ListJobsQuery, UpdateJobDto } from './dto/jobs.dto';

const WRITERS: OrgRole[] = [OrgRole.ADMIN, OrgRole.RECRUITER];

const publicSelect = {
  id: true, title: true, description: true, location: true, employmentType: true, publishedAt: true,
  organization: { select: { name: true, slug: true } },
} satisfies Prisma.JobSelect;

@Injectable()
export class JobsService {
  constructor(private prisma: PrismaService, private access: OrgAccessService, private audit: AuditService) {}

  /** Public board: only PUBLISHED jobs are ever returned. */
  async listPublished(q: ListJobsQuery) {
    const where: Prisma.JobWhereInput = {
      status: JobStatus.PUBLISHED,
      ...(q.q && { OR: [{ title: { contains: q.q, mode: 'insensitive' } }, { description: { contains: q.q, mode: 'insensitive' } }] }),
      ...(q.location && { location: { contains: q.location, mode: 'insensitive' } }),
      ...(q.type && { employmentType: q.type }),
    };
    const [total, items] = await this.prisma.$transaction([
      this.prisma.job.count({ where }),
      this.prisma.job.findMany({
        where, select: publicSelect, orderBy: { publishedAt: 'desc' },
        skip: (q.page - 1) * q.pageSize, take: q.pageSize,
      }),
    ]);
    return { items, page: q.page, pageSize: q.pageSize, total };
  }

  async getPublished(id: string) {
    const job = await this.prisma.job.findFirst({ where: { id, status: JobStatus.PUBLISHED }, select: publicSelect });
    if (!job) throw new NotFoundException('Job not found');
    return job;
  }

  async listForOrg(userId: string, orgId: string) {
    const m = await this.access.requireRole(userId, orgId, WRITERS);
    return this.prisma.job.findMany({ where: { organizationId: m.organizationId }, orderBy: { createdAt: 'desc' } });
  }

  async create(userId: string, orgId: string, dto: CreateJobDto) {
    const m = await this.access.requireRole(userId, orgId, WRITERS);
    return this.prisma.$transaction(async (tx) => {
      const job = await tx.job.create({ data: { ...dto, organizationId: m.organizationId } }); // tenant from membership
      await this.audit.record(tx, { organizationId: m.organizationId, actorId: userId, action: 'job.created', entityType: 'Job', entityId: job.id });
      return job;
    });
  }

  async update(userId: string, orgId: string, jobId: string, dto: UpdateJobDto) {
    const m = await this.access.requireRole(userId, orgId, WRITERS);
    return this.prisma.$transaction(async (tx) => {
      // Scoped lookup: a job id from another tenant is simply "not found".
      const job = await tx.job.findFirst({ where: { id: jobId, organizationId: m.organizationId } });
      if (!job) throw new NotFoundException('Job not found');
      if (job.status === JobStatus.CLOSED) throw new BadRequestException('Closed jobs cannot be edited');
      const publishing = dto.status === JobStatus.PUBLISHED && job.status !== JobStatus.PUBLISHED;
      const updated = await tx.job.update({
        where: { id: job.id },
        data: { ...dto, ...(publishing && { publishedAt: new Date() }) },
      });
      await this.audit.record(tx, { organizationId: m.organizationId, actorId: userId, action: 'job.updated', entityType: 'Job', entityId: job.id, metadata: { status: dto.status ?? null } });
      return updated;
    });
  }

  /** DELETE closes the vacancy (soft). Applications and history are retained. */
  async close(userId: string, orgId: string, jobId: string) {
    const m = await this.access.requireRole(userId, orgId, WRITERS);
    return this.prisma.$transaction(async (tx) => {
      const res = await tx.job.updateMany({
        where: { id: jobId, organizationId: m.organizationId, status: { not: JobStatus.CLOSED } },
        data: { status: JobStatus.CLOSED },
      });
      if (res.count === 0) throw new NotFoundException('Job not found');
      await this.audit.record(tx, { organizationId: m.organizationId, actorId: userId, action: 'job.closed', entityType: 'Job', entityId: jobId });
      return { id: jobId, status: JobStatus.CLOSED };
    });
  }
}
