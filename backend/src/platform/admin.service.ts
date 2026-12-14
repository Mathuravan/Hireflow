import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { OrgRole, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../common/audit.service';
import { PageQuery } from '../common/pagination';
import { AddMemberDto } from '../orgs/dto/orgs.dto';
import { AdminCreateOrgDto, UserSearchQuery } from './dto/platform.dto';

const isCode = (e: unknown, code: string) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === code;

/** Platform-wide operations. Every method is only reachable through PlatformAdminGuard. */
@Injectable()
export class AdminService {
  constructor(private prisma: PrismaService, private audit: AuditService) {}

  async overview() {
    const [organizations, users, recruiters, orgAdmins, candidates, recent] = await Promise.all([
      this.prisma.organization.count(),
      this.prisma.user.count(),
      this.prisma.user.count({ where: { memberships: { some: { role: OrgRole.RECRUITER } } } }),
      this.prisma.user.count({ where: { memberships: { some: { role: OrgRole.ADMIN } } } }),
      this.prisma.user.count({ where: { memberships: { none: {} } } }), // candidate = no memberships
      this.prisma.auditEvent.findMany({ orderBy: { createdAt: 'desc' }, take: 10, include: { organization: { select: { name: true } } } }),
    ]);
    return {
      organizations, users, recruiters, orgAdmins, candidates,
      recentActivity: recent.map((e) => ({ id: e.id, action: e.action, entityType: e.entityType, createdAt: e.createdAt, organizationName: e.organization?.name ?? null })),
    };
  }

  async listOrgs(q: PageQuery) {
    const [total, items] = await this.prisma.$transaction([
      this.prisma.organization.count(),
      this.prisma.organization.findMany({
        orderBy: { createdAt: 'desc' }, skip: (q.page - 1) * q.pageSize, take: q.pageSize,
        include: { _count: { select: { memberships: true, jobs: true } } },
      }),
    ]);
    return { items, page: q.page, pageSize: q.pageSize, total };
  }

  async createOrg(actorId: string, dto: AdminCreateOrgDto) {
    const owner = await this.prisma.user.findUnique({ where: { email: dto.adminEmail } });
    if (!owner) throw new NotFoundException('No registered user with that email');
    try {
      return await this.prisma.$transaction(async (tx) => {
        const org = await tx.organization.create({ data: { name: dto.name, slug: dto.slug } });
        await tx.membership.create({ data: { userId: owner.id, organizationId: org.id, role: OrgRole.ADMIN } });
        await this.audit.record(tx, {
          organizationId: org.id, actorId, action: 'org.created', entityType: 'Organization', entityId: org.id,
          metadata: { by: 'platform-admin', adminUserId: owner.id },
        });
        return org;
      });
    } catch (e) {
      if (isCode(e, 'P2002')) throw new ConflictException('Slug already taken');
      throw e;
    }
  }

  /** Assign an EXISTING user to any organization (never creates accounts). */
  async addMember(actorId: string, orgId: string, dto: AddMemberDto) {
    const org = await this.prisma.organization.findUnique({ where: { id: orgId } });
    if (!org) throw new NotFoundException('Organization not found');
    const target = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (!target) throw new NotFoundException('No registered user with that email');
    try {
      return await this.prisma.$transaction(async (tx) => {
        const created = await tx.membership.create({ data: { userId: target.id, organizationId: org.id, role: dto.role } });
        await this.audit.record(tx, {
          organizationId: org.id, actorId, action: 'member.added', entityType: 'Membership', entityId: created.id,
          metadata: { role: dto.role, by: 'platform-admin' },
        });
        return { id: created.id, role: created.role, userId: target.id };
      });
    } catch (e) {
      if (isCode(e, 'P2002')) throw new ConflictException('User is already a member');
      throw e;
    }
  }

  async listUsers(q: UserSearchQuery) {
    const where: Prisma.UserWhereInput = q.q
      ? { OR: [{ email: { contains: q.q, mode: 'insensitive' } }, { name: { contains: q.q, mode: 'insensitive' } }] }
      : {};
    const [total, items] = await this.prisma.$transaction([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({
        where, orderBy: { createdAt: 'desc' }, skip: (q.page - 1) * q.pageSize, take: q.pageSize,
        select: {
          id: true, email: true, name: true, isPlatformAdmin: true, createdAt: true,
          memberships: { select: { role: true, organization: { select: { id: true, name: true } } } },
        },
      }),
    ]);
    return { items, page: q.page, pageSize: q.pageSize, total };
  }

  async userDetail(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true, email: true, name: true, isPlatformAdmin: true, createdAt: true,
        memberships: { select: { id: true, role: true, organization: { select: { id: true, name: true } } } },
        _count: { select: { applications: true } },
      },
    });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }
}
