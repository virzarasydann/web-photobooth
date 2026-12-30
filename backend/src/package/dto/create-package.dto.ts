import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

export enum StatusData {
  AKTIF = 'AKTIF',
  NON_AKTIF = 'NON_AKTIF',
}

export const PACKAGE_ICONS = [
  'kamera',
  'berdua',
  'ramai',
  'printer',
  'palet',
  'kuas',
  'pengguna',
  'video',
  'jam',
  'chat',
  'unduh',
  'centang',
] as const;

export class CreatePackageDto {
  @IsString({ message: 'Nama paket harus berupa teks' })
  @IsNotEmpty({ message: 'Nama paket tidak boleh kosong' })
  @MaxLength(100, { message: 'Nama paket maksimal 100 karakter' })
  name: string;

  @IsOptional()
  @IsString({ message: 'Deskripsi harus berupa teks' })
  description?: string;

  @IsOptional()
  @IsEnum(StatusData, {
    message: 'Status harus bernilai AKTIF atau NON_AKTIF',
  })
  status?: StatusData;

  @IsOptional()
  @IsBoolean({ message: 'Populer harus berupa boolean (true/false)' })
  populer?: boolean;

  @IsInt({ message: 'Harga harus berupa bilangan bulat' })
  @Min(0, { message: 'Harga tidak boleh kurang dari 0' })
  @IsNotEmpty({ message: 'Harga tidak boleh kosong' })
  harga: number;

  @IsOptional()
  @IsString({ message: 'Satuan harus berupa teks' })
  @MaxLength(10, { message: 'Satuan maksimal 10 karakter' })
  satuan?: string;

  @IsOptional()
  @IsString({ message: 'Catatan harus berupa teks' })
  catatan?: string;

  @IsOptional()
  @IsString({ message: 'Label harus berupa teks' })
  @MaxLength(50, { message: 'Label maksimal 50 karakter' })
  label?: string;

  @IsOptional()
  @IsIn(PACKAGE_ICONS, { message: 'Ikon paket tidak dikenal' })
  ikon?: string;

  @IsOptional()
  @IsArray({ message: 'Fitur harus berupa daftar teks' })
  @ArrayMaxSize(8, { message: 'Fitur maksimal 8 poin' })
  @IsString({ each: true, message: 'Setiap fitur harus berupa teks' })
  @MaxLength(150, {
    each: true,
    message: 'Setiap fitur maksimal 150 karakter',
  })
  fitur?: string[];
}
