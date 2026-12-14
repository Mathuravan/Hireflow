import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query, UseGuards } from '@nestjs/common';
import { AdminService } from './admin.service';
import { AdminCreateOrgDto, UserSearchQuery } from './dto/platform.dto';
import { AddMemberDto } from '../orgs/dto/orgs.dto';
import { PageQuery } from '../common/pagination';
import { AuthUser, CurrentUser } from '../common/current-user.decorator';
import { PlatformAdminGuard } from '../common/platform-admin.guard';

@Controller('admin')
@UseGuards(PlatformAdminGuard)
export class AdminController {
  constructor(private admin: AdminService) {}

  @Get('overview') overview() { return this.admin.overview(); }
  @Get('orgs') orgs(@Query() q: PageQuery) { return this.admin.listOrgs(q); }
  @Post('orgs') createOrg(@CurrentUser() u: AuthUser, @Body() dto: AdminCreateOrgDto) { return this.admin.createOrg(u.id, dto); }
  @Post('orgs/:orgId/members')
  addMember(@CurrentUser() u: AuthUser, @Param('orgId', ParseUUIDPipe) orgId: string, @Body() dto: AddMemberDto) { return this.admin.addMember(u.id, orgId, dto); }
  @Get('users') users(@Query() q: UserSearchQuery) { return this.admin.listUsers(q); }
  @Get('users/:id') user(@Param('id', ParseUUIDPipe) id: string) { return this.admin.userDetail(id); }
}
