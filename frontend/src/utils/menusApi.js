import { apiRequest } from './apiClient.js'

export function fetchMyMenus() {
  return apiRequest('/menus/me')
}

export function fetchMenus() {
  return apiRequest('/menus')
}

export function createMenu(data) {
  return apiRequest('/menus', { method: 'POST', body: data })
}

export function updateMenu(id, data) {
  return apiRequest(`/menus/${id}`, {
    method: 'PATCH',
    body: data,
  })
}

export function setMenuRoles(id, roleIds) {
  return apiRequest(`/menus/${id}/roles`, {
    method: 'PUT',
    body: { roleIds },
  })
}

export function deleteMenu(id) {
  return apiRequest(`/menus/${id}`, { method: 'DELETE' })
}
