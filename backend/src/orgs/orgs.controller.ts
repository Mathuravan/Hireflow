import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { OrgsService } from './orgs.service';
import { AddMemberDto, ChangeRoleDto, CreateOrgDto, UpdateOrgDto } from './dto/orgs.dto';
import { AuthUser, CurrentUser } from '../common/current-user.decorator';
import { PlatformAdminGuard } from '../common/platform-admin.guard';

@Controller('orgs')
export class OrgsController {
  constructor(private orgs: OrgsService) {}

  /** Behavior change (Phase 3): only platform admins may found organizations. Remove @UseGuards to revert. */
  @Post() @UseGuards(PlatformAdminGuard)
  create(@CurrentUser() u: AuthUser, @Body() dto: CreateOrgDto) { return this.orgs.create(u.id, dto); }

  @Get(':orgId') get(@CurrentUser() u: AuthUser, @Param('orgId', ParseUUIDPipe) orgId: string) { return this.orgs.get(u.id, orgId); }
  @Patch(':orgId') update(@CurrentUser() u: AuthUser, @Param('orgId', ParseUUIDPipe) orgId: string, @Body() dto: UpdateOrgDto) { return this.orgs.update(u.id, orgId, dto); }

  @Get(':orgId/members') members(@CurrentUser() u: AuthUser, @Param('orgId', ParseUUIDPipe) orgId: string) { return this.orgs.listMembers(u.id, orgId); }
  @Post(':orgId/members') addMember(@CurrentUser() u: AuthUser, @Param('orgId', ParseUUIDPipe) orgId: string, @Body() dto: AddMemberDto) { return this.orgs.addMember(u.id, orgId, dto); }
  @Patch(':orgId/members/:membershipId')
  changeRole(@CurrentUser() u: AuthUser, @Param('orgId', ParseUUIDPipe) orgId: string, @Param('membershipId', ParseUUIDPipe) mid: string, @Body() dto: ChangeRoleDto) {
    return this.orgs.changeRole(u.id, orgId, mid, dto);
  }
  @Delete(':orgId/members/:membershipId') @HttpCode(204)
  async removeMember(@CurrentUser() u: AuthUser, @Param('orgId', ParseUUIDPipe) orgId: string, @Param('membershipId', ParseUUIDPipe) mid: string) {
    await this.orgs.removeMember(u.id, orgId, mid);
  }

  @Get(':orgId/audit') audit(@CurrentUser() u: AuthUser, @Param('orgId', ParseUUIDPipe) orgId: string) { return this.orgs.audit_list(u.id, orgId); }
}
