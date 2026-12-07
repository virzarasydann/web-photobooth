import type { JwtSignOptions } from '@nestjs/jwt';

// Rahasia JWT selalu dibaca dari .env, tidak pernah ditulis langsung di kode.
export function getJwtSecret(): string {
  const secret = process.env['JWT_SECRET'];
  if (!secret) {
    throw new Error(
      'JWT_SECRET belum diisi di file .env (lihat contoh di .env.example)',
    );
  }
  return secret;
}

// Lama berlaku token, contoh: "1d", "12h", "30m". Default 1 hari.
export function getJwtExpiresIn(): JwtSignOptions['expiresIn'] {
  return (process.env['JWT_EXPIRES_IN'] ?? '1d') as JwtSignOptions['expiresIn'];
}
