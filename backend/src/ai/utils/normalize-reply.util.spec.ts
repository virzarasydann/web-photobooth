import { describe, expect, it } from 'vitest';
import { normalizeReply } from './normalize-reply.util.js';

describe('normalizeReply', () => {
  it('menghapus tanda tebal ** dan __', () => {
    expect(normalizeReply('1. **Booking** – pesan paket')).toBe(
      '1. Booking – pesan paket',
    );
    expect(normalizeReply('Harga __Rp 150.000__')).toBe('Harga Rp 150.000');
  });

  it('menghapus ** yang tidak berpasangan (jawaban terpotong)', () => {
    expect(normalizeReply('6. **Galeri – Semua foto')).toBe(
      '6. Galeri – Semua foto',
    );
  });

  it('menghapus tanda judul # dan mengganti bullet * menjadi -', () => {
    expect(
      normalizeReply('## Cara Pakai\n* Pilih template\n+ Ambil foto'),
    ).toBe('Cara Pakai\n- Pilih template\n- Ambil foto');
  });

  it('menghapus *miring* dan `kode` tanpa merusak perkalian', () => {
    expect(normalizeReply('Klik *Mulai* lalu tekan `Snap`.')).toBe(
      'Klik Mulai lalu tekan Snap.',
    );
    expect(normalizeReply('Ukuran 2*6 inch')).toBe('Ukuran 2*6 inch');
  });

  it('merapikan baris kosong berlebih dan spasi di ujung', () => {
    expect(normalizeReply('  Halo\n\n\n\nApa kabar?  ')).toBe(
      'Halo\n\nApa kabar?',
    );
  });
});
