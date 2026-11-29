import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { MetricsService } from './metrics.service';
import { AuthUser, CurrentUser } from '../common/current-user.decorator';

@Controller('orgs')
export class MetricsController {
  constructor(private metrics: MetricsService) {}
  @Get(':orgId/metrics')
  get(@CurrentUser() u: AuthUser, @Param('orgId', ParseUUIDPipe) orgId: string) { return this.metrics.forOrg(u.id, orgId); }
}
