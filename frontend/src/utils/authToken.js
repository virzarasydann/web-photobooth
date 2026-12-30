import { ROLE_HOME } from '@/config/authConfig.js'

const TOKEN_KEY = 'access_token'

export function saveToken(token) {
  localStorage.setItem(TOKEN_KEY, token)
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY)
}

export function removeToken() {
  localStorage.removeItem(TOKEN_KEY)
}

export function getTokenPayload() {
  const token = getToken()
  if (!token) return null

  try {
    const payloadPart = token.split('.')[1]
    const base64 = payloadPart
      .replace(/-/g, '+')
      .replace(/_/g, '/')
    return JSON.parse(atob(base64))
  } catch {
    return null
  }
}

export function isTokenExpired() {
  const payload = getTokenPayload()
  if (!payload) return true
  if (!payload.exp) return false
  return payload.exp * 1000 <= Date.now()
}

export function isLoggedIn() {
  return Boolean(getToken()) && !isTokenExpired()
}

export function getUserRole() {
  return getTokenPayload()?.role ?? null
}

export function getHomeByRole(role) {
  return ROLE_HOME[role] ?? '/'
}
