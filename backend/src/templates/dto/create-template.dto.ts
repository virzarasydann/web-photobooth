import { plainToInstance, Transform, Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export const TEMPLATE_STATUSES = ['draft', 'published', 'disabled'] as const;
export type TemplateStatus = (typeof TEMPLATE_STATUSES)[number];

export const TEMPLATE_ACCESS_LEVELS = ['guest', 'user'] as const;
export type TemplateAccessLevel = (typeof TEMPLATE_ACCESS_LEVELS)[number];

export const SLOT_SHAPES = ['rect', 'circle'] as const;

export class SlotConfigDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  slotIndex!: number;

  @IsString()
  @IsIn(SLOT_SHAPES, { message: 'Bentuk slot harus rect atau circle' })
  shape!: string;

  @Type(() => Number)
  @IsNumber()
  x!: number;

  @Type(() => Number)
  @IsNumber()
  y!: number;

  @Type(() => Number)
  @IsNumber()
  @Min(1)
  width!: number;

  @Type(() => Number)
  @IsNumber()
  @Min(1)
  height!: number;
}

function parseSlotConfigsValue(value: unknown): unknown {
  let parsed = value;
  if (typeof value === 'string') {
    try {
      parsed = JSON.parse(value);
    } catch {
      return value;
    }
  }
  if (!Array.isArray(parsed)) return parsed;
  return parsed.map((item) => {
    if (item instanceof SlotConfigDto) return item;
    if (item && typeof item === 'object' && !Array.isArray(item)) {
      return plainToInstance(SlotConfigDto, item);
    }
    return item;
  });
}

function parseBooleanValue(value: unknown): unknown {
  if (typeof value === 'boolean') return value;
  if (value === 'true' || value === '1') return true;
  if (value === 'false' || value === '0') return false;
  return value;
}

export class CreateTemplateDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty({ message: 'Nama template wajib diisi' })
  @MaxLength(20, { message: 'Nama template maksimal 20 karakter' })
  name!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  backgroundUrl?: string;

  @Transform(({ value }) =>
    value === undefined || value === '' ? value : Number(value),
  )
  @IsInt({ message: 'Jumlah slot harus berupa bilangan bulat' })
  @Min(1, { message: 'Jumlah slot minimal 1' })
  slot!: number;

  @IsOptional()
  @Transform(({ value }) => parseBooleanValue(value))
  @IsBoolean({ message: 'isOverlay harus berupa boolean' })
  isOverlay?: boolean;

  @Transform(({ value }) => parseSlotConfigsValue(value))
  @IsArray({ message: 'slotConfigs harus berupa array' })
  @ArrayMinSize(1, { message: 'slotConfigs minimal berisi 1 slot' })
  @ValidateNested({ each: true })
  @Type(() => SlotConfigDto)
  slotConfigs!: SlotConfigDto[];

  // Hanya dipakai untuk Super Admin; diabaikan di service untuk Admin.
  @IsOptional()
  @IsIn(TEMPLATE_STATUSES, {
    message: 'Status harus draft, published, atau disabled',
  })
  status?: TemplateStatus;

  // Hanya dipakai untuk Super Admin; diabaikan di service untuk Admin.
  @IsOptional()
  @IsIn(TEMPLATE_ACCESS_LEVELS, {
    message: 'accessLevel harus guest atau user',
  })
  accessLevel?: TemplateAccessLevel;
}
