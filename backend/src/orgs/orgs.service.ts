import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Membership, OrgRole, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { OrgAccessService } from '../common/org-access.service';
import { AuditService } from '../common/audit.service';
import { AddMemberDto, ChangeRoleDto, CreateOrgDto, UpdateOrgDto } from './dto/orgs.dto';

const ANY: OrgRole[] = [OrgRole.ADMIN, OrgRole.RECRUITER];
const ADMIN_ONLY: OrgRole[] = [OrgRole.ADMIN];
type Tx = Prisma.TransactionClient;
const isCode = (e: unknown, code: string) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === code;

@Injectable()
export class OrgsService {
  constructor(private prisma: PrismaService, private access: OrgAccessService, private audit: AuditService) {}

  /** Any signed-in user may found an organization and becomes its ADMIN (restricted in Phase 3). */
  async create(userId: string, dto: CreateOrgDto) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const org = await tx.organization.create({ data: { name: dto.name, slug: dto.slug } });
        await tx.membership.create({ data: { userId, organizationId: org.id, role: OrgRole.ADMIN } });
        await this.audit.record(tx, { organizationId: org.id, actorId: userId, action: 'org.created', entityType: 'Organization', entityId: org.id });
        return org;
      });
    } catch (e) {
      if (isCode(e, 'P2002')) throw new ConflictException('Slug already taken');
      throw e;
    }
  }

  async get(userId: string, orgId: string) {
    const m = await this.access.requireRole(userId, orgId, ANY);
    return this.prisma.organization.findUniqueOrThrow({ where: { id: m.organizationId } });
  }

  async update(userId: string, orgId: string, dto: UpdateOrgDto) {
    const m = await this.access.requireRole(userId, orgId, ADMIN_ONLY);
    if (dto.name === undefined && dto.slug === undefined) throw new BadRequestException('Nothing to update');
    try {
      return await this.prisma.$transaction(async (tx) => {
        const org = await tx.organization.update({ where: { id: m.organizationId }, data: { name: dto.name, slug: dto.slug } });
        await this.audit.record(tx, {
          organizationId: m.organizationId, actorId: userId, action: 'org.updated',
          entityType: 'Organization', entityId: m.organizationId, metadata: { name: dto.name ?? null, slug: dto.slug ?? null },
        });
        return org;
      });
    } catch (e) {
      if (isCode(e, 'P2002')) throw new ConflictException('Slug already taken');
      throw e;
    }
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

  /** Adds an EXISTING user (never creates accounts). Same user can join many orgs; unique(user, org) blocks duplicates. */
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
      if (isCode(e, 'P2002')) throw new ConflictException('User is already a member');
      throw e;
    }
  }

  async changeRole(userId: string, orgId: string, membershipId: string, dto: ChangeRoleDto) {
    const m = await this.access.requireRole(userId, orgId, ADMIN_ONLY);
    return this.serializable(async (tx) => {
      // Scoped by the organization from the caller's membership: other orgs' ids are "not found".
      const target = await tx.membership.findFirst({ where: { id: membershipId, organizationId: m.organizationId } });
      if (!target) throw new NotFoundException('Membership not found');
      if (target.role === dto.role) return { id: target.id, role: target.role };
      if (dto.role !== OrgRole.ADMIN) await this.guardLastAdmin(tx, m.organizationId, target);
      const updated = await tx.membership.update({ where: { id: target.id }, data: { role: dto.role } });
      await this.audit.record(tx, {
        organizationId: m.organizationId, actorId: userId, action: 'member.role_changed',
        entityType: 'Membership', entityId: target.id, metadata: { from: target.role, to: dto.role },
      });
      return { id: updated.id, role: updated.role };
    });
  }

  /** Deletes ONLY the membership row. The user account and their other memberships are untouched. */
  async removeMember(userId: string, orgId: string, membershipId: string) {
    const m = await this.access.requireRole(userId, orgId, ADMIN_ONLY);
    await this.serializable(async (tx) => {
      const target = await tx.membership.findFirst({ where: { id: membershipId, organizationId: m.organizationId } });
      if (!target) throw new NotFoundException('Membership not found');
      await this.guardLastAdmin(tx, m.organizationId, target);
      await tx.membership.delete({ where: { id: target.id } });
      await this.audit.record(tx, {
        organizationId: m.organizationId, actorId: userId, action: 'member.removed',
        entityType: 'Membership', entityId: target.id, metadata: { userId: target.userId, role: target.role },
      });
    });
  }

  async audit_list(userId: string, orgId: string) {
    const m = await this.access.requireRole(userId, orgId, ADMIN_ONLY);
    return this.prisma.auditEvent.findMany({ where: { organizationId: m.organizationId }, orderBy: { createdAt: 'desc' }, take: 100 });
  }

  /** An organization must always keep at least one ADMIN. */
  private async guardLastAdmin(tx: Tx, organizationId: string, target: Membership) {
    if (target.role !== OrgRole.ADMIN) return;
    const admins = await tx.membership.count({ where: { organizationId, role: OrgRole.ADMIN } });
    if (admins <= 1) throw new ConflictException('An organization must keep at least one admin');
  }

  /** Serializable isolation stops two admins from demoting each other at the same moment and leaving zero admins. */
  private async serializable<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
    try {
      return await this.prisma.$transaction(fn, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (e) {
      if (isCode(e, 'P2034')) throw new ConflictException('Concurrent change detected; please retry');
      throw e;
    }
  }
}