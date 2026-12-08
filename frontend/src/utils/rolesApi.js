import { apiRequest } from './apiClient.js'

export function fetchRoles() {
  return apiRequest('/roles')
}

export function createRole(data) {
  return apiRequest('/roles', { method: 'POST', body: data })
}

export function updateRole(id, data) {
  return apiRequest(`/roles/${id}`, {
    method: 'PATCH',
    body: data,
  })
}

export function deleteRole(id) {
  return apiRequest(`/roles/${id}`, { method: 'DELETE' })
}

export function fetchUsers() {
  return apiRequest('/users')
}

export function createUser(data) {
  return apiRequest('/users', { method: 'POST', body: data })
}

export function updateUser(id, data) {
  return apiRequest(`/users/${id}`, {
    method: 'PATCH',
    body: data,
  })
}

export function deleteUser(id) {
  return apiRequest(`/users/${id}`, { method: 'DELETE' })
}
