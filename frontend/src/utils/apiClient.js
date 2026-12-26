import router from '@/router'
import { getToken, removeToken } from './authToken.js'

// Semua request ke backend lewat file ini: header Authorization,
// parsing JSON, dan pesan error ditangani di satu tempat.
export const API_BASE_URL =
  import.meta.env?.VITE_API_BASE_URL ||
  'http://localhost:3000'

const STATUS_MESSAGES = {
  400: 'Data yang dikirim tidak valid.',
  401: 'Sesi berakhir, silakan login kembali.',
  403: 'Anda tidak memiliki akses ke fitur ini.',
  404: 'Data tidak ditemukan.',
  409: 'Data sudah terdaftar.',
  500: 'Terjadi kesalahan pada server. Coba lagi nanti.',
}

const NETWORK_ERROR_MESSAGE =
  'Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.'

// code: kode error opsional dari backend (misalnya "AI_QUOTA_EXCEEDED")
export class ApiError extends Error {
  constructor(message, status, code = null) {
    super(message)
    this.status = status
    this.code = code
  }
}

// Backend NestJS mengirim { message: string | string[] }.
// Pesan validasi berupa array digabung jadi satu kalimat.
function getErrorMessage(data, status) {
  const message = data?.message
  if (Array.isArray(message)) return message.join('. ')
  if (typeof message === 'string' && message) return message
  return STATUS_MESSAGES[status] || STATUS_MESSAGES[500]
}

function handleSessionExpired() {
  removeToken()
  router.push({
    name: 'login',
    query: { pesan: 'sesi-berakhir' },
  })
}

// auth: false untuk endpoint publik (login, register).
export async function apiRequest(
  path,
  { method = 'GET', body, auth = true, headers } = {},
) {
  const isFormData =
    typeof FormData !== 'undefined' &&
    body instanceof FormData
  const token = auth ? getToken() : null
  const options = {
    method,
    headers: {
      ...(isFormData
        ? {}
        : { 'Content-Type': 'application/json' }),
      ...headers,
    },
  }
  if (token) {
    options.headers.Authorization = `Bearer ${token}`
  }
  // Body hanya dikirim kalau ada (request GET tidak boleh punya body)
  if (body !== undefined && body !== null) {
    options.body = isFormData ? body : JSON.stringify(body)
  }

  let response
  try {
    response = await fetch(
      `${API_BASE_URL}${path}`,
      options,
    )
  } catch {
    throw new ApiError(NETWORK_ERROR_MESSAGE, 0)
  }

  const data = await response.json().catch(() => null)

  if (!response.ok) {
    // Token ditolak backend (kedaluwarsa/tidak valid) → keluar otomatis
    if (response.status === 401 && token) {
      handleSessionExpired()
    }
    throw new ApiError(
      getErrorMessage(data, response.status),
      response.status,
      data?.code ?? null,
    )
  }

  return data
}
