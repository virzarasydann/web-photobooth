export const ROLE = {
  SUPER_ADMIN: 'Super Admin',
  ADMIN: 'Admin',
  USER: 'User',
}

export const ACCESS = {
  ADMIN_AREA: [ROLE.ADMIN, ROLE.SUPER_ADMIN],
  SUPER_ADMIN_AREA: [ROLE.SUPER_ADMIN],
}

export const ROLE_HOME = {
  [ROLE.SUPER_ADMIN]: '/role',
  [ROLE.ADMIN]: '/admin',
  [ROLE.USER]: '/member',
}

export const ROLE_LABEL = {
  [ROLE.SUPER_ADMIN]: 'Super Admin',
  [ROLE.ADMIN]: 'Administrator',
  [ROLE.USER]: 'Member Studio',
}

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
