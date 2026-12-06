import * as bcrypt from 'bcrypt';

const SALT_ROUNDS = 10;

// Satu-satunya tempat password di-hash. Dipakai oleh register,
// POST /users, dan PATCH /users.
export function hashPassword(plainPassword: string): Promise<string> {
  return bcrypt.hash(plainPassword, SALT_ROUNDS);
}

export function comparePassword(
  plainPassword: string,
  hashedPassword: string,
): Promise<boolean> {
  return bcrypt.compare(plainPassword, hashedPassword);
}
