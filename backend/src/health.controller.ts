import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { Public } from './common/public.decorator';
import { PrismaService } from './prisma/prisma.service';

@Controller('health')
@SkipThrottle()
export class HealthController {
  constructor(private prisma: PrismaService) {}

  /** Liveness: process is up. */
  @Public() @Get() live() { return { status: 'ok' }; }

  /** Readiness: database reachable. */
  @Public() @Get('ready')
  async ready() {
    try { await this.prisma.$queryRaw`SELECT 1`; return { status: 'ready' }; }
    catch { throw new ServiceUnavailableException('database unavailable'); }
  }
}
