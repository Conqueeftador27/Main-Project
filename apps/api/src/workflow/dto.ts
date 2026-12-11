import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class ApplicationItemDto {
  @IsOptional()
  @IsString()
  catalogItemId?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name: string;

  @IsNumber()
  @Min(1)
  cashPricePeso: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  downPaymentPeso?: number;
}

export class CreateApplicationDto {
  @IsIn(['cash', 'item'])
  kind: 'cash' | 'item';

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  borrowerName: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  borrowerMobile?: string;

  @IsOptional()
  @IsEmail()
  borrowerEmail?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  productName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(240)
  purpose?: string;

  @IsOptional()
  @IsNumber()
  @Min(1)
  amountPeso?: number;

  @IsNumber()
  @IsIn([3, 6, 9, 12])
  months: number;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => ApplicationItemDto)
  items?: ApplicationItemDto[];
}

export class InvestigationDto {
  @IsIn(['verified', 'flagged'])
  decision: 'verified' | 'flagged';

  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  comments: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  riskScore?: string;
}

export class RecommendDto {
  @IsIn(['recommend', 'decline'])
  decision: 'recommend' | 'decline';

  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  comments: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  riskScore?: string;

  @IsOptional()
  @IsString()
  @Matches(/^\d+(\.\d{1,2})?$/)
  monthlyCapacityPeso?: string;
}

export class ManagerDecisionDto {
  @IsIn(['approve', 'endorse', 'reject', 'return'])
  action: 'approve' | 'endorse' | 'reject' | 'return';

  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  comments: string;
}

export class FinalDecisionDto {
  @IsIn(['approve', 'reject', 'return'])
  action: 'approve' | 'reject' | 'return';

  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  comments: string;
}

export class DownPaymentDto {
  @IsNumber()
  @Min(1)
  amountPeso: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  reference: string;

  @IsIn(['cash', 'gcash', 'maya', 'bank'])
  method: 'cash' | 'gcash' | 'maya' | 'bank';
}

export class ReleaseDto {
  @IsOptional()
  @IsString()
  @MaxLength(240)
  receivedBy?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

export class DisburseDto {
  @IsIn(['cash', 'gcash', 'maya', 'bank'])
  method: 'cash' | 'gcash' | 'maya' | 'bank';

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  destination: string;
}

export class RecordPaymentDto {
  @IsIn(['installment', 'down_payment'])
  kind: 'installment' | 'down_payment';

  @IsNumber()
  @Min(1)
  amountPeso: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  reference: string;

  @IsIn(['cash', 'gcash', 'maya', 'bank'])
  method: 'cash' | 'gcash' | 'maya' | 'bank';
}

export class ReversePaymentDto {
  @IsString()
  @MinLength(5)
  @MaxLength(500)
  reason: string;
}

export class CollectionActivityDto {
  @IsIn(['sms', 'email', 'push', 'call', 'visit'])
  channel: 'sms' | 'email' | 'push' | 'call' | 'visit';

  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  outcome: string;

  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'promiseDate must be YYYY-MM-DD' })
  promiseDate?: string;

  @IsOptional()
  @IsString()
  @Matches(/^\d+(\.\d{1,2})?$/)
  promiseAmountPeso?: string;

  @IsOptional()
  @IsBoolean()
  escalate?: boolean;
}
