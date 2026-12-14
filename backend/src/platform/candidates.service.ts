import { Injectable, NotFoundException } from '@nestjs/common';
import { OrgRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { OrgAccessService } from '../common/org-access.service';

/**
 * A recruiter may view a candidate ONLY if that candidate has applied to one of the recruiter's own
 * organization's jobs. The org comes from the caller's membership; the candidate id alone grants nothing.
 * Only that organization's applications are returned, never the candidate's applications elsewhere.
 */
@Injectable()
export class CandidatesService {
  constructor(private prisma: PrismaService, private access: OrgAccessService) {}

  async detail(userId: string, orgId: string, candidateId: string) {
    const m = await this.access.requireRole(userId, orgId, [OrgRole.ADMIN, OrgRole.RECRUITER]);
    const applications = await this.prisma.application.findMany({
      where: { candidateId, job: { organizationId: m.organizationId } },
      orderBy: { createdAt: 'desc' },
      include: {
        job: { select: { id: true, title: true } },
        history: { orderBy: { createdAt: 'asc' }, select: { fromStage: true, toStage: true, createdAt: true } },
      },
    });
    if (applications.length === 0) throw new NotFoundException('Candidate not found');
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: candidateId },
      select: { id: true, name: true, email: true, profile: { select: { headline: true, phone: true, location: true, summary: true, skills: true } } },
    });
    return { user, applications };
  }
}
