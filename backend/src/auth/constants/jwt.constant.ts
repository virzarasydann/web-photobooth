import type { JwtSignOptions } from '@nestjs/jwt';

export function getJwtSecret(): string {
  const secret = process.env['JWT_SECRET'];
  if (!secret) {
    throw new Error(
      'JWT_SECRET belum diisi di file .env (lihat contoh di .env.example)',
    );
  }
  return secret;
}

export function getJwtExpiresIn(): JwtSignOptions['expiresIn'] {
  return (process.env['JWT_EXPIRES_IN'] ?? '1d') as JwtSignOptions['expiresIn'];
}
