// Nama role harus sama persis dengan isi kolom roles.name di database.
export const ROLE = {
  SUPER_ADMIN: 'Super Admin',
  ADMIN: 'Admin',
  USER: 'User',
} as const;

export type RoleName = (typeof ROLE)[keyof typeof ROLE];

// Role yang otomatis diberikan saat user mendaftar lewat /auth/register.
export const DEFAULT_ROLE: RoleName = ROLE.USER;

// Role yang boleh diberikan superadmin lewat POST/PATCH /users.
// Admin = member yang sudah menyewa paket (dinaikkan manual oleh superadmin).
// TODO: setelah tabel pesanan/paket sewa final, akses admin juga perlu dicek
// berdasarkan paket yang disewa, bukan hanya berdasarkan role.
export const ASSIGNABLE_ROLES: RoleName[] = [ROLE.ADMIN, ROLE.USER];
