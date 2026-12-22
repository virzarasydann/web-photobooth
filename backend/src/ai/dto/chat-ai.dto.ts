import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class ChatAiDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'Pesan prompt harus berupa teks' })
  @IsNotEmpty({ message: 'Pesan tidak boleh kosong' })
  @MaxLength(2000, { message: 'Pesan maksimal 2000 karakter' })
  prompt!: string;
}
