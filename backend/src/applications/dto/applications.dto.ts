import { IsEnum, IsInt, IsOptional, IsUUID, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { Stage } from '@prisma/client';
import { PageQuery } from '../../common/pagination';

export class ChangeStageDto {
  @IsEnum(Stage) toStage: Stage;
  /** Optimistic concurrency token as last seen by the client. */
  @IsInt() @Min(0) expectedVersion: number;
}
export class OrgApplicationsQuery extends PageQuery {
  @IsOptional() @IsEnum(Stage) stage?: Stage;
  @IsOptional() @IsUUID() jobId?: string;
}
