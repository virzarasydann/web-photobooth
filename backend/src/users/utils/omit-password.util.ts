// Membuang field password sebelum data user dikirim ke response.
export function omitPassword<T extends { password?: string | null }>(
  user: T,
): Omit<T, 'password'> {
  const { password: _password, ...userWithoutPassword } = user;
  return userWithoutPassword;
}
