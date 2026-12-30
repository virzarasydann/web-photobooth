import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { CreatePackageDto } from './create-package.dto.js';
import { UpdatePackageDto } from './update-package.dto.js';

const pipe = new ValidationPipe({ whitelist: true, transform: true });

async function validate(metatype: typeof CreatePackageDto, body: unknown) {
  return pipe.transform(body, { type: 'body', metatype });
}

async function messagesOf(metatype: typeof CreatePackageDto, body: unknown) {
  try {
    await validate(metatype, body);
    return [];
  } catch (error) {
    expect(error).toBeInstanceOf(BadRequestException);
    const response = (error as BadRequestException).getResponse() as {
      message: string[];
    };
    return response.message;
  }
}

const paketValid = {
  name: 'Paket Kafe & Toko',
  harga: 750000,
  satuan: '/ bulan',
  label: 'Untuk Kafe & Toko',
  ikon: 'kamera',
  fitur: ['1 akun Admin', 'Template custom tanpa batas'],
};

describe('CreatePackageDto', () => {
  it('accepts a B2B package with label, ikon and fitur', async () => {
    const result = (await validate(
      CreatePackageDto,
      paketValid,
    )) as CreatePackageDto;

    expect(result.fitur).toEqual(paketValid.fitur);
    expect(result.ikon).toBe('kamera');
  });

  it('rejects an unknown ikon', async () => {
    const messages = await messagesOf(CreatePackageDto, {
      ...paketValid,
      ikon: 'roket',
    });

    expect(messages).toContain('Ikon paket tidak dikenal');
  });

  it('rejects fitur that is not a list of text or has too many items', async () => {
    const bukanTeks = await messagesOf(CreatePackageDto, {
      ...paketValid,
      fitur: ['ok', 5],
    });
    const terlaluBanyak = await messagesOf(CreatePackageDto, {
      ...paketValid,
      fitur: Array.from({ length: 9 }, (_, i) => `Fitur ${i + 1}`),
    });

    expect(bukanTeks).toContain('Setiap fitur harus berupa teks');
    expect(terlaluBanyak).toContain('Fitur maksimal 8 poin');
  });

  it('update accepts a status-only body for deactivation', async () => {
    const result = (await validate(UpdatePackageDto, {
      status: 'NON_AKTIF',
    })) as UpdatePackageDto;

    expect(result.status).toBe('NON_AKTIF');
  });
});
