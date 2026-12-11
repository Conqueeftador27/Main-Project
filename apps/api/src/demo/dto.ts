import { IsEmail, IsNotEmpty, IsObject, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

export class CreateBorrowerDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name: string;

  @IsOptional()
  @IsString()
  @Matches(/^\+?[0-9\s-]{10,20}$/, { message: 'Enter a valid mobile number' })
  mobile?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsString()
  @IsNotEmpty()
  entityId: string;
}

export class UpdateDemoSettingsDto {
  /** Field values for one settings category; validated against the stored shape. */
  @IsObject()
  values: Record<string, string | boolean>;
}
