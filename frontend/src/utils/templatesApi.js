import { API_BASE_URL, apiRequest } from './apiClient.js'

export function resolveTemplateAssetUrl(url) {
  if (!url || typeof url !== 'string') return ''
  if (
    url.startsWith('http://') ||
    url.startsWith('https://') ||
    url.startsWith('data:') ||
    url.startsWith('blob:')
  ) {
    return url
  }
  if (url.startsWith('uploads/')) {
    return `${API_BASE_URL}/${url}`
  }
  if (url.startsWith('/uploads/')) {
    return `${API_BASE_URL}${url}`
  }
  return url
}

// Samakan nama field dari response backend (slotConfigs, accessLevel, isOverlay)
// ke kontrak komponen frontend (slotsConfig, isOverlay) di satu tempat.
export function normalizeTemplate(raw) {
  if (!raw || typeof raw !== 'object') return null
  const rawConfigs = Array.isArray(raw.slotConfigs)
    ? raw.slotConfigs
    : Array.isArray(raw.slotsConfig)
      ? raw.slotsConfig
      : []

  return {
    id: raw.id,
    name: raw.name ?? '',
    description: raw.description ?? '',
    rawBackgroundUrl: raw.backgroundUrl ?? '',
    backgroundUrl: resolveTemplateAssetUrl(raw.backgroundUrl),
    slot: Number(raw.slot ?? rawConfigs.length ?? 0),
    isOverlay: Boolean(raw.isOverlay),
    slotsConfig: rawConfigs,
    status: raw.status ?? 'draft',
    accessLevel: raw.accessLevel ?? 'user',
    ownerId: raw.ownerId ?? null,
    createdAt: raw.createdAt ?? null,
    updatedAt: raw.updatedAt ?? null,
  }
}

function normalizeList(list) {
  if (!Array.isArray(list)) return []
  return list.map(normalizeTemplate).filter(Boolean)
}

// Guest membuka daftar yang sama tanpa token. apiRequest hanya
// mengirim header Authorization kalau token memang ada.
export async function fetchTemplates() {
  const data = await apiRequest('/templates')
  return normalizeList(data)
}

export async function fetchMyTemplates() {
  const data = await apiRequest('/templates/mine')
  return normalizeList(data)
}

export async function fetchManageTemplates() {
  const data = await apiRequest('/templates/manage')
  return normalizeList(data)
}

export async function fetchTemplateById(id) {
  const data = await apiRequest(`/templates/${encodeURIComponent(id)}`)
  return normalizeTemplate(data)
}

export async function createTemplate(formData) {
  const data = await apiRequest('/templates', {
    method: 'POST',
    body: formData,
  })
  return normalizeTemplate(data)
}

export async function updateTemplate(id, formData) {
  const data = await apiRequest(`/templates/${id}`, {
    method: 'PATCH',
    body: formData,
  })
  return normalizeTemplate(data)
}

export function deleteTemplate(id) {
  return apiRequest(`/templates/${id}`, {
    method: 'DELETE',
  })
}
