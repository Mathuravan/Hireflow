import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { OrgRole, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { OrgAccessService } from '../common/org-access.service';
import { AuditService } from '../common/audit.service';
import { AddMemberDto, CreateOrgDto } from './dto/orgs.dto';

const ANY: OrgRole[] = [OrgRole.ADMIN, OrgRole.RECRUITER];
const ADMIN_ONLY: OrgRole[] = [OrgRole.ADMIN];

@Injectable()
export class OrgsService {
  constructor(private prisma: PrismaService, private access: OrgAccessService, private audit: AuditService) {}

  /** Any signed-in user may found an organization and becomes its ADMIN. */
  async create(userId: string, dto: CreateOrgDto) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const org = await tx.organization.create({ data: { name: dto.name, slug: dto.slug } });
        await tx.membership.create({ data: { userId, organizationId: org.id, role: OrgRole.ADMIN } });
        await this.audit.record(tx, { organizationId: org.id, actorId: userId, action: 'org.created', entityType: 'Organization', entityId: org.id });
        return org;
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') throw new ConflictException('Slug already taken');
      throw e;
    }
  }

  async get(userId: string, orgId: string) {
    const m = await this.access.requireRole(userId, orgId, ANY);
    return this.prisma.organization.findUniqueOrThrow({ where: { id: m.organizationId } });
  }

  async listMembers(userId: string, orgId: string) {
    const m = await this.access.requireRole(userId, orgId, ADMIN_ONLY);
    const rows = await this.prisma.membership.findMany({
      where: { organizationId: m.organizationId },
      include: { user: { select: { id: true, email: true, name: true } } },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map((r) => ({ id: r.id, role: r.role, user: r.user }));
  }

  /** Adds an EXISTING user (invite-by-email flow is a documented future improvement). */
  async addMember(userId: string, orgId: string, dto: AddMemberDto) {
    const m = await this.access.requireRole(userId, orgId, ADMIN_ONLY);
    const target = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (!target) throw new NotFoundException('No registered user with that email');
    try {
      return await this.prisma.$transaction(async (tx) => {
        const created = await tx.membership.create({ data: { userId: target.id, organizationId: m.organizationId, role: dto.role } });
        await this.audit.record(tx, {
          organizationId: m.organizationId, actorId: userId, action: 'member.added',
          entityType: 'Membership', entityId: created.id, metadata: { role: dto.role },
        });
        return { id: created.id, role: created.role, userId: target.id };
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') throw new ConflictException('User is already a member');
      throw e;
    }
  }

  async audit_list(userId: string, orgId: string) {
    const m = await this.access.requireRole(userId, orgId, ADMIN_ONLY);
    return this.prisma.auditEvent.findMany({ where: { organizationId: m.organizationId }, orderBy: { createdAt: 'desc' }, take: 100 });
  }
}
