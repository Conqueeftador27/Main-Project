import { ArrayMaxSize, IsArray, IsEmail, IsEnum, IsInt, IsNumber, IsOptional, IsString, Matches, Max, Min, MinLength } from 'class-validator';
import { EntityType } from '../store/store.service';

export class CreateEntityDto {
  @IsString()
  @MinLength(2)
  legalName: string;

  @IsEnum(['lending_company', 'financing_company', 'cooperative'])
  type: EntityType;

  @IsOptional()
  @IsString()
  timezone?: string;

  @IsOptional()
  @IsEmail()
  complaintsEmail?: string;

  @IsOptional()
  @IsString()
  supportPhone?: string;
}

export class UpsertLicenseDto {
  @IsEnum(['SEC', 'CDA'])
  regulator: 'SEC' | 'CDA';

  @IsString()
  @MinLength(1)
  registrationNumber: string;

  @IsString()
  @MinLength(1)
  certificateNumber: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1_000_000_000_000)
  capitalTierPeso?: number;

  @IsOptional()
  @IsEnum(['sandbox_only', 'not_registered', 'active', 'suspended', 'revoked'])
  status?: 'sandbox_only' | 'not_registered' | 'active' | 'suspended' | 'revoked';
}

export class CreateOlpDto {
  @IsString()
  @MinLength(2)
  brandName: string;

  @IsOptional()
  @IsString()
  appId?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  domains?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  @Matches(/^https?:\/\//, { each: true, message: 'Store links must be URLs' })
  storeLinks?: string[];
}

export class ApprovalCheckDto {
  @IsNumber()
  @Min(0.01)
  @Max(1_000_000_000_000)
  amountPeso: number;
}
