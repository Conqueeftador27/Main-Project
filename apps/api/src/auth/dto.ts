import { IsEmail, IsOptional, IsString, Length, Matches, MaxLength, MinLength } from 'class-validator';

export class RequestOtpDto {
  @IsString()
  @Matches(/^\+?[0-9\s-]{10,20}$/, { message: 'Enter a valid mobile number' })
  mobile: string;
}

export class VerifyOtpDto {
  @IsString()
  @Matches(/^\+?[0-9\s-]{10,20}$/, { message: 'Enter a valid mobile number' })
  mobile: string;

  @IsString()
  @Length(6, 6)
  @Matches(/^\d{6}$/)
  code: string;

  @IsOptional()
  @IsString()
  displayName?: string;
}

export class RegisterDto {
  @IsEmail()
  email: string;

  @IsOptional()
  @IsString()
  @Matches(/^\+?[0-9\s-]{10,20}$/)
  mobile?: string;

  @IsString()
  @MinLength(1)
  displayName: string;

  @IsString()
  @MinLength(8)
  password: string;
  // Deliberately no role/permissions fields: server-side assignment only.
}

export class LoginDto {
  /** Current staff-friendly field: accepts a username or an email address. */
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(254)
  usernameOrEmail?: string;

  /** Legacy field retained so existing clients and tests keep working. */
  @IsOptional()
  @IsEmail()
  email?: string;

  @IsString()
  @MinLength(1)
  password: string;
}

export class ChangePasswordDto {
  @IsString()
  @MinLength(1)
  currentPassword: string;

  @IsString()
  @MinLength(12)
  @MaxLength(128)
  newPassword: string;
}

export class ForgotPasswordDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(254)
  usernameOrEmail?: string;

  @IsOptional()
  @IsEmail()
  email?: string;
}

export class ResetPasswordDto {
  @IsString()
  @MinLength(1)
  token: string;

  @IsString()
  @MinLength(12)
  @MaxLength(128)
  newPassword: string;
}

export class RefreshDto {
  @IsString()
  refreshToken: string;
}

export class LogoutDto {
  @IsOptional()
  @IsString()
  refreshToken?: string;
}

export class MfaCodeDto {
  @IsString()
  @Length(6, 6)
  @Matches(/^\d{6}$/)
  code: string;
}

export class MfaVerifyDto {
  @IsString()
  @MinLength(1)
  mfaToken: string;

  @IsString()
  @Length(6, 6)
  @Matches(/^\d{6}$/)
  code: string;
}
