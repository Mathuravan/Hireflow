import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { CandidatesService } from './candidates.service';
import { AuthUser, CurrentUser } from '../common/current-user.decorator';

@Controller('orgs')
export class CandidatesController {
  constructor(private candidates: CandidatesService) {}
  @Get(':orgId/candidates/:candidateId')
  detail(@CurrentUser() u: AuthUser, @Param('orgId', ParseUUIDPipe) orgId: string, @Param('candidateId', ParseUUIDPipe) candidateId: string) {
    return this.candidates.detail(u.id, orgId, candidateId);
  }
}
