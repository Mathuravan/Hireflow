import { Body, Controller, Get, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { OrgsService } from './orgs.service';
import { AddMemberDto, CreateOrgDto } from './dto/orgs.dto';
import { AuthUser, CurrentUser } from '../common/current-user.decorator';

@Controller('orgs')
export class OrgsController {
  constructor(private orgs: OrgsService) {}

  @Post() create(@CurrentUser() u: AuthUser, @Body() dto: CreateOrgDto) { return this.orgs.create(u.id, dto); }
  @Get(':orgId') get(@CurrentUser() u: AuthUser, @Param('orgId', ParseUUIDPipe) orgId: string) { return this.orgs.get(u.id, orgId); }
  @Get(':orgId/members') members(@CurrentUser() u: AuthUser, @Param('orgId', ParseUUIDPipe) orgId: string) { return this.orgs.listMembers(u.id, orgId); }
  @Post(':orgId/members') addMember(@CurrentUser() u: AuthUser, @Param('orgId', ParseUUIDPipe) orgId: string, @Body() dto: AddMemberDto) { return this.orgs.addMember(u.id, orgId, dto); }
  @Get(':orgId/audit') audit(@CurrentUser() u: AuthUser, @Param('orgId', ParseUUIDPipe) orgId: string) { return this.orgs.audit_list(u.id, orgId); }
}
