import { IsInt, IsNumber, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

export class CreateApplicationDto {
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

  @IsOptional()
  @IsString()
  @MaxLength(500)
  purpose?: string;
}

export class AffordabilityDto {
  @IsNumber()
  @Min(0)
  monthlyIncomePeso: number;

  @IsNumber()
  @Min(0)
  existingDebtsPeso: number;

  @IsNumber()
  @Min(0)
  livingExpensesPeso: number;
}

export class RejectApplicationDto {
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  reason: string;
}

export class ApproveApplicationDto {
  @IsOptional()
  @IsString()
  coApproverUserId?: string;
}

export class AppealApplicationDto {
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  message?: string;
}
