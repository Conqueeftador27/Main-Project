import { IsEnum, IsInt, IsNumber, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

export class CreatePaymentIntentDto {
  @IsString()
  loanAccountId: string;

  @IsNumber()
  @Min(0.01)
  @Max(1_000_000_000_000)
  amountPeso: number;

  @IsEnum(['gcash', 'maya', 'bank'])
  channel: 'gcash' | 'maya' | 'bank';

  @IsString()
  @MinLength(8)
  @MaxLength(128)
  idempotencyKey: string;
}

export class PaymentWebhookDto {
  @IsString()
  providerRef: string;

  @IsEnum(['success', 'failed'])
  providerStatus: 'success' | 'failed';

  @IsNumber()
  @Min(0.01)
  amountPeso: number;
}

export class ReversePaymentDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

export class CreateCheckoutSessionDto {
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  successUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2048)
  cancelUrl?: string;
}
