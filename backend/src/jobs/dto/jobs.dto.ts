import { IsEnum, IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { JobStatus } from '@prisma/client';
import { PageQuery } from '../../common/pagination';

export const EMPLOYMENT_TYPES = ['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERNSHIP'] as const;

export class CreateJobDto {
  @IsString() @MinLength(3) @MaxLength(120) title: string;
  @IsString() @MinLength(10) @MaxLength(10000) description: string;
  @IsString() @MinLength(2) @MaxLength(120) location: string;
  @IsOptional() @IsIn(EMPLOYMENT_TYPES) employmentType?: (typeof EMPLOYMENT_TYPES)[number];
}
/** Note: no organizationId and no status-by-default-publish: tenant comes from membership. */
export class UpdateJobDto {
  @IsOptional() @IsString() @MinLength(3) @MaxLength(120) title?: string;
  @IsOptional() @IsString() @MinLength(10) @MaxLength(10000) description?: string;
  @IsOptional() @IsString() @MinLength(2) @MaxLength(120) location?: string;
  @IsOptional() @IsIn(EMPLOYMENT_TYPES) employmentType?: (typeof EMPLOYMENT_TYPES)[number];
  @IsOptional() @IsEnum(JobStatus) status?: JobStatus;
}
export class ListJobsQuery extends PageQuery {
  @IsOptional() @IsString() @MaxLength(100) q?: string;
  @IsOptional() @IsString() @MaxLength(100) location?: string;
  @IsOptional() @IsIn(EMPLOYMENT_TYPES) type?: (typeof EMPLOYMENT_TYPES)[number];
}
