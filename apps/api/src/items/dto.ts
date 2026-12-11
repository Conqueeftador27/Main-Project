import { IsEnum, IsInt, IsNumber, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

export class CreateMerchantDto {
  @IsString()
  entityId: string;

  @IsString()
  @MinLength(2)
  name: string;

  @IsOptional()
  @IsString()
  permitRef?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  payoutAccountMasked?: string;
}

export class CreateCatalogItemDto {
  @IsString()
  entityId: string;

  @IsOptional()
  @IsString()
  merchantId?: string;

  @IsString()
  @MinLength(2)
  name: string;

  @IsEnum(['Gadgets', 'Appliances'])
  category: 'Gadgets' | 'Appliances';

  @IsNumber()
  @Min(0.01)
  @Max(1_000_000_000_000)
  cashPricePeso: number;

  @IsInt()
  @Min(0)
  stock: number;
}

export class AdjustStockDto {
  @IsInt()
  @Min(-100000)
  @Max(100000)
  delta: number;
}

export class CreateItemFinancingDto {
  @IsString()
  entityId: string;

  @IsString()
  catalogItemId: string;

  @IsInt()
  @Min(1)
  @Max(60)
  months: number;

  @IsOptional()
  @IsString()
  applicationId?: string;
}

export class LinkLoanDto {
  @IsString()
  loanAccountId: string;
}
