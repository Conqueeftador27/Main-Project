import { ArrayMaxSize, ArrayMinSize, IsArray, IsEnum, IsInt, IsNumber, IsOptional, IsString, Matches, Max, Min, MinLength } from 'class-validator';

export class CreateProductDto {
  @IsString()
  entityId: string;

  @IsString()
  @Matches(/^[a-z0-9_]+$/)
  code: string;

  @IsString()
  @MinLength(2)
  name: string;

  @IsEnum(['cash', 'item'])
  kind: 'cash' | 'item';
}

export class CreateTermsVersionDto {
  @IsString()
  @MinLength(1)
  versionLabel: string;

  @IsNumber()
  @Min(0)
  minAmountPeso: number;

  @IsNumber()
  @Min(0.01)
  maxAmountPeso: number;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(12)
  @IsInt({ each: true })
  @Min(1, { each: true })
  @Max(60, { each: true })
  allowedTermsMonths: number[];

  @IsEnum(['outstanding_balance', 'flat'])
  interestMethod: 'outstanding_balance' | 'flat';

  @IsNumber()
  @Min(0)
  @Max(100)
  nominalMonthlyRatePercent: number;

  @IsNumber()
  @Min(0)
  @Max(100)
  feePercent: number;

  @IsNumber()
  @Min(0)
  @Max(100)
  latePenaltyMonthlyPercent: number;
}

export class QuoteDto {
  @IsString()
  entityId: string;

  @IsString()
  productId: string;

  @IsNumber()
  @Min(0.01)
  @Max(1_000_000_000_000)
  amountPeso: number;

  @IsInt()
  @Min(1)
  @Max(60)
  months: number;
}

export class CreateDisclosureDto extends QuoteDto {
  @IsOptional()
  @IsString()
  personId?: string;
}
