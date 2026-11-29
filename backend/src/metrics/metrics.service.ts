import { Injectable } from '@nestjs/common';
import { JobStatus, OrgRole, Stage } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { OrgAccessService } from '../common/org-access.service';

@Injectable()
export class MetricsService {
  constructor(private prisma: PrismaService, private access: OrgAccessService) {}

  async forOrg(userId: string, orgId: string) {
    const m = await this.access.requireRole(userId, orgId, [OrgRole.ADMIN, OrgRole.RECRUITER]);
    const [activeJobs, byStage] = await Promise.all([
      this.prisma.job.count({ where: { organizationId: m.organizationId, status: JobStatus.PUBLISHED } }),
      this.prisma.application.groupBy({ by: ['stage'], where: { job: { organizationId: m.organizationId } }, _count: { _all: true } }),
    ]);
    const applicationsByStage = Object.fromEntries(Object.values(Stage).map((s) => [s, 0])) as Record<Stage, number>;
    for (const row of byStage) applicationsByStage[row.stage] = row._count._all;
    const totalApplications = Object.values(applicationsByStage).reduce((a, b) => a + b, 0);
    return { activeJobs, totalApplications, applicationsByStage };
  }
}
