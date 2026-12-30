import { apiRequest } from './apiClient.js'

export const IKON_PAKET = [
  'kamera',
  'berdua',
  'ramai',
  'printer',
  'palet',
  'kuas',
  'pengguna',
  'video',
  'jam',
  'chat',
  'unduh',
  'centang',
]

const formatRupiah = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
})

export function formatHarga(harga) {
  return formatRupiah.format(Number(harga) || 0)
}

export function fetchPackages() {
  return apiRequest('/package', { auth: false })
}

export function fetchManagePackages() {
  return apiRequest('/package/manage')
}

export function createPackage(data) {
  return apiRequest('/package', {
    method: 'POST',
    body: data,
  })
}

export function updatePackage(id, data) {
  return apiRequest(`/package/${id}`, {
    method: 'PATCH',
    body: data,
  })
}
