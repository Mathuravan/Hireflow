import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApplicationsService } from './applications.service';
import { ChangeStageDto, OrgApplicationsQuery } from './dto/applications.dto';
import { PageQuery } from '../common/pagination';
import { AuthUser, CurrentUser } from '../common/current-user.decorator';

@Controller()
export class ApplicationsController {
  constructor(private apps: ApplicationsService) {}

  @Post('jobs/:id/applications')
  apply(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) jobId: string) { return this.apps.apply(u.id, jobId); }

  @Get('me/applications')
  mine(@CurrentUser() u: AuthUser, @Query() q: PageQuery) { return this.apps.listMine(u.id, q); }

  @Get('orgs/:orgId/applications')
  forOrg(@CurrentUser() u: AuthUser, @Param('orgId', ParseUUIDPipe) orgId: string, @Query() q: OrgApplicationsQuery) { return this.apps.listForOrg(u.id, orgId, q); }

  @Patch('orgs/:orgId/applications/:id/stage')
  stage(@CurrentUser() u: AuthUser, @Param('orgId', ParseUUIDPipe) orgId: string, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ChangeStageDto) {
    return this.apps.changeStage(u.id, orgId, id, dto);
  }
}
