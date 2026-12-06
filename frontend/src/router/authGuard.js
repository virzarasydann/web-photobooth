import {
  getHomeByRole,
  getToken,
  getUserRole,
  isLoggedIn,
  isTokenExpired,
  removeToken,
} from '@/utils/authToken.js'

// Route dianggap butuh login kalau punya meta requiresAuth atau roles.
function needsLogin(route) {
  return Boolean(
    route.meta.requiresAuth || route.meta.roles,
  )
}

// Apakah role ini boleh membuka route tersebut?
// Dipakai navigation guard dan halaman login (untuk redirect).
export function canAccessRoute(route, role) {
  const allowedRoles = route.meta.roles
  if (!allowedRoles) return true
  return allowedRoles.includes(role)
}

export function authGuard(to) {
  // 1. Token kedaluwarsa → hapus token
  if (getToken() && isTokenExpired()) {
    removeToken()
    if (needsLogin(to)) {
      return {
        name: 'login',
        query: {
          pesan: 'sesi-berakhir',
          redirect: to.fullPath,
        },
      }
    }
  }

  const loggedIn = isLoggedIn()
  const role = getUserRole()

  // 2. Sudah login tapi membuka login/register → ke halaman role-nya
  if (to.meta.guestOnly && loggedIn) {
    return getHomeByRole(role)
  }

  // 3. Belum login → ke login, simpan alamat tujuan
  if (needsLogin(to) && !loggedIn) {
    return {
      name: 'login',
      query: { redirect: to.fullPath },
    }
  }

  // 4. Role tidak cocok → ke halaman role-nya sendiri
  if (loggedIn && !canAccessRoute(to, role)) {
    return getHomeByRole(role)
  }

  return true
}
