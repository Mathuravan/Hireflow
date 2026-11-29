import { Global, Module } from '@nestjs/common';
import { OrgAccessService } from './org-access.service';
import { AuditService } from './audit.service';

@Global()
@Module({ providers: [OrgAccessService, AuditService], exports: [OrgAccessService, AuditService] })
export class CommonModule {}
