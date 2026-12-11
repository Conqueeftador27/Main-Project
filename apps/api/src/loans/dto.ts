import { IsEnum, IsOptional, IsString, MinLength } from 'class-validator';

export class BookLoanDto {
  @IsString()
  applicationId: string;

  @IsEnum(['gcash', 'maya', 'bank'])
  method: 'gcash' | 'maya' | 'bank';

  @IsString()
  @MinLength(4)
  destinationMasked: string;

  // Full destination details for the live provider adapter (sandbox may omit them).
  @IsOptional()
  @IsString()
  destinationAccountNumber?: string;

  @IsOptional()
  @IsString()
  destinationAccountName?: string;

  @IsOptional()
  @IsString()
  destinationBic?: string;
}
