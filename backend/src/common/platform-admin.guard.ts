import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Platform-wide administrators (a flag on User, not an organization role).
 * Checked against the DATABASE on every request, so revoking the flag takes effect immediately.
 * Runs after the global JwtAuthGuard, which sets req.user.
 */
@Injectable()
export class PlatformAdminGuard implements CanActivate {
  constructor(private prisma: PrismaService) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const user = ctx.switchToHttp().getRequest().user as { id: string } | undefined;
    if (!user) throw new UnauthorizedException('Authentication required');
    const row = await this.prisma.user.findUnique({ where: { id: user.id }, select: { isPlatformAdmin: true } });
    if (!row?.isPlatformAdmin) throw new ForbiddenException('Platform administrator access required');
    return true;
  }
}
