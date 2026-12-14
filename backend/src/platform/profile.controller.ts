import { Body, Controller, Get, Put } from '@nestjs/common';
import { ProfileService } from './profile.service';
import { ProfileDto } from './dto/platform.dto';
import { AuthUser, CurrentUser } from '../common/current-user.decorator';

@Controller('me')
export class ProfileController {
  constructor(private profile: ProfileService) {}
  @Get('profile') get(@CurrentUser() u: AuthUser) { return this.profile.get(u.id); }
  @Put('profile') put(@CurrentUser() u: AuthUser, @Body() dto: ProfileDto) { return this.profile.upsert(u.id, dto); }
}
