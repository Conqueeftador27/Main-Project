import { IsBoolean, IsEnum, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

export class CreateAccountDto {
  @IsString()
  entityId: string;

  @IsEnum(['borrower', 'lender'])
  type: 'borrower' | 'lender';
}

export class RegisterDocumentDto {
  @IsString()
  entityId: string;

  @IsEnum(['gov_id', 'selfie', 'proof_of_income', 'proof_of_address', 'business_permit', 'other'])
  docType: 'gov_id' | 'selfie' | 'proof_of_income' | 'proof_of_address' | 'business_permit' | 'other';

  @IsString()
  @MinLength(1)
  @MaxLength(255)
  fileName: string;

  @IsEnum(['image/png', 'image/jpeg', 'application/pdf'])
  contentType: 'image/png' | 'image/jpeg' | 'application/pdf';

  @IsString()
  @MaxLength(8_000_000)
  contentBase64: string;
}

export class ReviewDocumentDto {
  @IsEnum(['verify', 'reject'])
  decision: 'verify' | 'reject';

  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

export class ConsentDto {
  @IsString()
  entityId: string;

  @IsEnum(['service', 'bureau', 'marketing', 'device_permissions'])
  purpose: 'service' | 'bureau' | 'marketing' | 'device_permissions';

  @IsBoolean()
  granted: boolean;

  @IsOptional()
  @IsString()
  noticeVersion?: string;
}

export class CreatePrivacyRequestDto {
  @IsString()
  entityId: string;

  @IsEnum(['access', 'rectification', 'erasure', 'portability', 'objection'])
  type: 'access' | 'rectification' | 'erasure' | 'portability' | 'objection';

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  message?: string;
}

export class PrivacyRequestActionDto {
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  outcomeNote?: string;
}

export class CreateBreachDto {
  @IsString()
  entityId: string;

  @IsString()
  @MinLength(2)
  title: string;

  @IsString()
  @MinLength(1)
  summary: string;

  @IsInt()
  @Min(0)
  @Max(100_000_000)
  subjectsAffected: number;
}
