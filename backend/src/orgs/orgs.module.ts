import { Module } from '@nestjs/common';
import { OrgsController } from './orgs.controller';
import { OrgsService } from './orgs.service';
import { PlatformAdminGuard } from '../common/platform-admin.guard';

@Module({ controllers: [OrgsController], providers: [OrgsService, PlatformAdminGuard] })
export class OrgsModule {}
