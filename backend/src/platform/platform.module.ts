import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { ProfileController } from './profile.controller';
import { ProfileService } from './profile.service';
import { CandidatesController } from './candidates.controller';
import { CandidatesService } from './candidates.service';
import { PlatformAdminGuard } from '../common/platform-admin.guard';

@Module({
  controllers: [AdminController, ProfileController, CandidatesController],
  providers: [AdminService, ProfileService, CandidatesService, PlatformAdminGuard],
})
export class PlatformModule {}
