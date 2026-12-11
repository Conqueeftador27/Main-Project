import { IsBoolean, IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateComplaintDto {
  @IsString()
  entityId: string;

  @IsString()
  @MinLength(1)
  @MaxLength(100)
  category: string;

  @IsString()
  @MinLength(1)
  @MaxLength(4000)
  message: string;
}

export class ResolveComplaintDto {
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  resolutionNote?: string;
}

export class SuspendChargesDto {
  @IsBoolean()
  suspended: boolean;
}

export class CreateCollectionCaseDto {
  @IsString()
  loanAccountId: string;
}

export class LogCollectionActivityDto {
  @IsEnum(['sms', 'email', 'push', 'call'])
  channel: 'sms' | 'email' | 'push' | 'call';

  @IsEnum(['payment_reminder', 'due_today', 'overdue_notice'])
  templateCode: 'payment_reminder' | 'due_today' | 'overdue_notice';

  @IsString()
  @MinLength(1)
  @MaxLength(500)
  outcome: string;
}
