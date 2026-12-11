import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ACCESS_LEVELS, ACCESS_MODULES } from './access-catalog';

const LEVEL_VALUES = ACCESS_LEVELS.map((row) => row.value);
const MODULE_VALUES = ACCESS_MODULES.map((row) => row.key);
const SCOPE_VALUES = ['all', 'branch', 'own', 'assigned', 'pending'] as const;

export class CreateRoleDto {
  @IsString()
  @Matches(/^[a-z][a-z0-9_]{2,39}$/, { message: 'Role code must be lowercase letters, numbers or underscores.' })
  code: string;

  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(240)
  description?: string;

  @IsOptional()
  @IsInt()
  rank?: number;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(ACCESS_MODULES.length)
  @ValidateNested({ each: true })
  @Type(() => ModuleAccessDto)
  modules?: ModuleAccessDto[];
}

export class ModuleAccessDto {
  @IsIn(MODULE_VALUES)
  moduleKey: string;

  @IsIn(LEVEL_VALUES)
  level: (typeof LEVEL_VALUES)[number];

  @IsIn(SCOPE_VALUES)
  scope: (typeof SCOPE_VALUES)[number];
}

export class UpdateRoleDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(240)
  description?: string;

  @IsOptional()
  @IsIn(['active', 'inactive'])
  status?: 'active' | 'inactive';

  @IsOptional()
  @IsInt()
  rank?: number;
}

export class SetRoleModuleDto {
  @IsIn(MODULE_VALUES)
  moduleKey: string;

  @IsIn(LEVEL_VALUES)
  level: (typeof LEVEL_VALUES)[number];

  @IsIn(SCOPE_VALUES)
  scope: (typeof SCOPE_VALUES)[number];
}

export class DemoResetDto {
  /** Explicit confirmation is required before restoring the sample dataset. */
  @IsBoolean()
  confirm: boolean;
}

export class UpdatePolicyDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  roleCode?: string;

  @IsOptional()
  @IsString()
  @Matches(/^\d+(\.\d{1,2})?$/, { message: 'Use a peso amount such as 50000.00' })
  minAmountPeso?: string;

  @IsOptional()
  @IsString()
  @Matches(/^\d+(\.\d{1,2})?$/, { message: 'Use a peso amount such as 50000.00' })
  maxAmountPeso?: string;

  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(240)
  note?: string;
}
