// Semua pengaturan role & autentikasi dikumpulkan di sini,
// supaya tidak ada if-else role yang berulang di banyak file.

// Nama role harus sama persis dengan kolom roles.name di backend.
export const ROLE = {
  SUPER_ADMIN: 'Super Admin',
  ADMIN: 'Admin',
  USER: 'User',
}

// Daftar role yang boleh membuka area tertentu (dipakai router & sidebar).
export const ACCESS = {
  // TODO: setelah tabel pesanan/paket final, akses editor admin juga
  // perlu dicek berdasarkan paket yang disewa, bukan hanya role.
  ADMIN_AREA: [ROLE.ADMIN, ROLE.SUPER_ADMIN],
  SUPER_ADMIN_AREA: [ROLE.SUPER_ADMIN],
}

// Halaman tujuan setelah login untuk setiap role.
export const ROLE_HOME = {
  [ROLE.SUPER_ADMIN]: '/role',
  [ROLE.ADMIN]: '/admin',
  [ROLE.USER]: '/member',
}

// Teks role yang ditampilkan di sidebar.
export const ROLE_LABEL = {
  [ROLE.SUPER_ADMIN]: 'Super Admin',
  [ROLE.ADMIN]: 'Administrator',
  [ROLE.USER]: 'Member Studio',
}

// Pesan di halaman login, dipilih lewat query ?pesan=...
export const LOGIN_MESSAGES = {
  'registrasi-berhasil': {
    text: 'Registrasi berhasil, silakan login',
    variant: 'success',
  },
  'sesi-berakhir': {
    text: 'Sesi berakhir, silakan login kembali',
    variant: 'info',
  },
}
