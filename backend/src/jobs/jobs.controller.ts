import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { JobsService } from './jobs.service';
import { CreateJobDto, ListJobsQuery, UpdateJobDto } from './dto/jobs.dto';
import { Public } from '../common/public.decorator';
import { AuthUser, CurrentUser } from '../common/current-user.decorator';

@Controller()
export class JobsController {
  constructor(private jobs: JobsService) {}

  @Public() @Get('jobs') list(@Query() q: ListJobsQuery) { return this.jobs.listPublished(q); }
  @Public() @Get('jobs/:id') one(@Param('id', ParseUUIDPipe) id: string) { return this.jobs.getPublished(id); }

  @Get('orgs/:orgId/jobs')
  listOrg(@CurrentUser() u: AuthUser, @Param('orgId', ParseUUIDPipe) orgId: string) { return this.jobs.listForOrg(u.id, orgId); }

  @Post('orgs/:orgId/jobs')
  create(@CurrentUser() u: AuthUser, @Param('orgId', ParseUUIDPipe) orgId: string, @Body() dto: CreateJobDto) { return this.jobs.create(u.id, orgId, dto); }

  @Patch('orgs/:orgId/jobs/:id')
  update(@CurrentUser() u: AuthUser, @Param('orgId', ParseUUIDPipe) orgId: string, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateJobDto) {
    return this.jobs.update(u.id, orgId, id, dto);
  }

  @Delete('orgs/:orgId/jobs/:id')
  close(@CurrentUser() u: AuthUser, @Param('orgId', ParseUUIDPipe) orgId: string, @Param('id', ParseUUIDPipe) id: string) { return this.jobs.close(u.id, orgId, id); }
}
