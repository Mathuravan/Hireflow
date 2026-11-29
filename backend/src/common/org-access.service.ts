import { ForbiddenException, Injectable } from '@nestjs/common';
import { Membership, OrgRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Single choke point for organization authorization.
 *
 * The :orgId in a URL is only a selector telling us which of the caller's own
 * memberships to look up. Authority comes from the Membership ROW, never from the
 * request value. Callers must use the returned `membership.organizationId` for
 * every query afterwards.
 */
@Injectable()
export class OrgAccessService {
  constructor(private prisma: PrismaService) {}

  async requireRole(userId: string, orgIdFromRequest: string, allowed: OrgRole[]): Promise<Membership> {
    const membership = await this.prisma.membership.findUnique({
      where: { userId_organizationId: { userId, organizationId: orgIdFromRequest } },
    });
    // Same response for "not a member" and "wrong role": do not reveal which orgs exist.
    if (!membership || !allowed.includes(membership.role)) {
      throw new ForbiddenException('You do not have permission for this organization');
    }
    return membership;
  }
}
