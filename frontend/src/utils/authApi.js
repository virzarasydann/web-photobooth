import router from '@/router'
import { apiRequest } from './apiClient.js'
import { removeToken } from './authToken.js'

// Pemanggilan endpoint /auth dikumpulkan di sini.

export function loginUser(credentials) {
  return apiRequest('/auth/login', {
    method: 'POST',
    body: credentials,
    auth: false,
  })
}

export function registerUser(userData) {
  return apiRequest('/auth/register', {
    method: 'POST',
    body: userData,
    auth: false,
  })
}

export function fetchCurrentUser() {
  return apiRequest('/auth/me')
}

export function logoutUser() {
  removeToken()
  router.push({ name: 'login' })
}
