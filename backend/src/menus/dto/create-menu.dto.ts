import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';

export const MENU_ICONS = [
  'camera',
  'galeri',
  'paket',
  'editor',
  'akun',
  'role',
  'riwayat',
  'menu',
] as const;
export type MenuIcon = (typeof MENU_ICONS)[number];

export const MENU_SECTIONS = ['utama', 'admin', 'superadmin'] as const;
export type MenuSection = (typeof MENU_SECTIONS)[number];

function trimString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

function normalizeNullableString(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed === '' ? null : trimmed;
  }
  return value;
}

export class CreateMenuDto {
  @Transform(({ value }) => trimString(value))
  @IsString()
  @IsNotEmpty({ message: 'Kode menu wajib diisi' })
  @MaxLength(50, { message: 'Kode menu maksimal 50 karakter' })
  @Matches(/^[a-z0-9_]+$/, {
    message: 'Kode menu hanya boleh berisi huruf kecil, angka, dan garis bawah',
  })
  code!: string;

  @Transform(({ value }) => trimString(value))
  @IsString()
  @IsNotEmpty({ message: 'Label menu wajib diisi' })
  @MaxLength(50, { message: 'Label menu maksimal 50 karakter' })
  label!: string;

  @Transform(({ value }) => trimString(value))
  @IsString()
  @IsNotEmpty({ message: 'Path menu wajib diisi' })
  @MaxLength(100, { message: 'Path menu maksimal 100 karakter' })
  @Matches(/^\/.*/, { message: 'Path menu wajib diawali /' })
  path!: string;

  @IsIn(MENU_ICONS, {
    message: `Ikon harus salah satu dari: ${MENU_ICONS.join(', ')}`,
  })
  icon!: MenuIcon;

  @IsIn(MENU_SECTIONS, {
    message: `Section harus salah satu dari: ${MENU_SECTIONS.join(', ')}`,
  })
  section!: MenuSection;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Urutan menu harus berupa bilangan bulat' })
  sortOrder?: number;

  @IsOptional()
  @Transform(({ value }) => normalizeNullableString(value))
  @IsString()
  @MaxLength(20, { message: 'Teks badge maksimal 20 karakter' })
  badgeText?: string | null;

  @IsOptional()
  @Transform(({ value }) => normalizeNullableString(value))
  @IsString()
  @MaxLength(20, { message: 'Varian badge maksimal 20 karakter' })
  badgeVariant?: string | null;

  @IsOptional()
  @IsArray({ message: 'activePaths harus berupa array' })
  @IsString({ each: true, message: 'Setiap activePath harus berupa teks' })
  @Matches(/^\/.*/, {
    each: true,
    message: 'Setiap activePath wajib diawali /',
  })
  activePaths?: string[];

  @IsOptional()
  @IsBoolean({ message: 'isActive harus berupa boolean' })
  isActive?: boolean;

  @IsOptional()
  @IsArray({ message: 'roleIds harus berupa array' })
  @IsUUID('4', {
    each: true,
    message: 'Setiap roleId harus berupa UUID yang valid',
  })
  roleIds?: string[];
}
