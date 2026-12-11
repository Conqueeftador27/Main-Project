import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class CreateUserDto {
  @IsString()
  @Matches(/^[a-zA-Z0-9][a-zA-Z0-9._-]{2,39}$/, {
    message: 'Username must be 3-40 characters: letters, numbers, dot, underscore or dash.',
  })
  username: string;

  @IsString()
  @MinLength(12)
  @MaxLength(128)
  password: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  firstName: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  lastName: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  middleName?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  @Matches(/^\+?[0-9\s-]{10,20}$/, { message: 'Enter a valid mobile number' })
  mobile?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  employeeNo?: string;

  @IsString()
  @IsNotEmpty()
  entityId: string;

  @IsString()
  @IsNotEmpty()
  roleCode: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  department?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  jobTitle?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  branchId?: string;
}

export class UpdateUserDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  firstName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  middleName?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  lastName?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  @Matches(/^\+?[0-9\s-]{10,20}$/, { message: 'Enter a valid mobile number' })
  mobile?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  employeeNo?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  department?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  jobTitle?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  branchId?: string;
}

export class SetUserStatusDto {
  @IsIn(['active', 'suspended', 'deactivated'])
  status: 'active' | 'suspended' | 'deactivated';

  @IsOptional()
  @IsString()
  @MaxLength(200)
  reason?: string;
}

export class LockUserDto {
  @IsString()
  @MinLength(3)
  @MaxLength(200)
  reason: string;
}

export class AdminResetPasswordDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  reason?: string;
}

export class AssignmentDto {
  @IsString()
  @IsNotEmpty()
  entityId: string;

  @IsString()
  @IsNotEmpty()
  roleCode: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  employeeNo?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  department?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  jobTitle?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  branchId?: string;
}

export class SetAssignmentsDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => AssignmentDto)
  assignments: AssignmentDto[];
}
