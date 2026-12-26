import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { MAX_PROMPT_LENGTH } from '../ai.constants.js';

// Frontend hanya boleh mengirim teks pertanyaan. Field lain (misalnya
// "messages" atau role "system") dibuang oleh ValidationPipe whitelist.
export class ChatAiDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'Pesan prompt harus berupa teks' })
  @IsNotEmpty({ message: 'Pesan tidak boleh kosong' })
  @MaxLength(MAX_PROMPT_LENGTH, {
    message: `Pesan maksimal ${MAX_PROMPT_LENGTH} karakter`,
  })
  prompt!: string;
}
