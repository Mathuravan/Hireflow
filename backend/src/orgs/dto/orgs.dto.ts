import { IsEmail, IsEnum, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { Transform } from 'class-transformer';
import { OrgRole } from '@prisma/client';

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SLUG_MSG = 'slug must be lowercase letters, digits and hyphens';

export class CreateOrgDto {
  @IsString() @MinLength(2) @MaxLength(100) name: string;
  @IsString() @Matches(SLUG, { message: SLUG_MSG }) @MaxLength(50) slug: string;
}
export class UpdateOrgDto {
  @IsOptional() @IsString() @MinLength(2) @MaxLength(100) name?: string;
  @IsOptional() @IsString() @Matches(SLUG, { message: SLUG_MSG }) @MaxLength(50) slug?: string;
}
export class AddMemberDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value)) @IsEmail() email: string;
  @IsEnum(OrgRole) role: OrgRole;
}
export class ChangeRoleDto {
  @IsEnum(OrgRole) role: OrgRole;
}