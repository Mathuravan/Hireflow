import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';
import { Transform } from 'class-transformer';

const norm = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toLowerCase() : value);

export class RegisterDto {
  @Transform(norm) @IsEmail() @MaxLength(254) email: string;
  @IsString() @MinLength(1) @MaxLength(100) name: string;
  @IsString() @MinLength(10) @MaxLength(128) password: string;
}
export class LoginDto {
  @Transform(norm) @IsEmail() email: string;
  @IsString() @MaxLength(128) password: string;
}
