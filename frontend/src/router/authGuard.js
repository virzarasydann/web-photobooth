import {
  getHomeByRole,
  getToken,
  getUserRole,
  isLoggedIn,
  isTokenExpired,
  removeToken,
} from '@/utils/authToken.js'

function needsLogin(route) {
  return Boolean(
    route.meta.requiresAuth || route.meta.roles,
  )
}

export function canAccessRoute(route, role) {
  const allowedRoles = route.meta.roles
  if (!allowedRoles) return true
  return allowedRoles.includes(role)
}

export function authGuard(to) {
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

  if (to.meta.guestOnly && loggedIn) {
    return getHomeByRole(role)
  }

  if (needsLogin(to) && !loggedIn) {
    return {
      name: 'login',
      query: { redirect: to.fullPath },
    }
  }

  if (loggedIn && !canAccessRoute(to, role)) {
    return getHomeByRole(role)
  }

  return true
}
