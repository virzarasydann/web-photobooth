import { API_BASE_URL, apiRequest } from './apiClient.js'

export function uploadSharePhoto(formData) {
  return apiRequest('/galleries/share', {
    method: 'POST',
    body: formData,
  })
}

export function uploadShareOriginal(token, uploadSecret, formData) {
  return apiRequest(`/galleries/share/${encodeURIComponent(token)}/original`, {
    method: 'POST',
    body: formData,
    auth: false,
    headers: {
      'x-share-upload-secret': uploadSecret,
    },
  })
}

export function fetchSharedPhoto(token) {
  return apiRequest(`/galleries/share/${encodeURIComponent(token)}`, {
    auth: false,
  })
}

export function getSharedPhotoFileUrl(
  token,
  { download = false, variant = 'original' } = {},
) {
  const base = API_BASE_URL.replace(/\/+$/, '')
  const encoded = encodeURIComponent(token)
  const params = new URLSearchParams()
  if (variant === 'compressed') {
    params.set('variant', 'compressed')
  }
  if (download) {
    params.set('download', '1')
  }
  const query = params.toString()
  return `${base}/galleries/share/${encoded}/file${query ? `?${query}` : ''}`
}

export function buildPublicShareUrl(token, options = {}) {
  const rawBase =
    options.envBaseUrl !== undefined
      ? options.envBaseUrl
      : import.meta.env?.VITE_PUBLIC_BASE_URL
  const fallbackOrigin =
    options.origin !== undefined
      ? options.origin
      : typeof window !== 'undefined'
        ? window.location.origin
        : ''
  const base = String(rawBase || fallbackOrigin || '')
    .trim()
    .replace(/\/+$/, '')
  return `${base}/hasil/${encodeURIComponent(token)}`
}

export function isLocalhostShareUrl(url) {
  try {
    const { hostname } = new URL(url)
    return (
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname === '::1' ||
      hostname === '[::1]'
    )
  } catch {
    return false
  }
}
