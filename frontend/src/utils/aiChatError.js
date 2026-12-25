// Mengubah error dari request chat AI menjadi isi alert:
// variant (warna/ikon), title, text, dan canRetry (tombol "Coba lagi").
// "code" berasal dari backend (lihat AI_ERROR di backend/src/ai/ai.constants.ts).

const ALERT_BY_CODE = {
  AI_QUOTA_EXCEEDED: {
    variant: 'peringatan',
    title: 'Kuota AI habis',
  },
  AI_TOKEN_LIMIT: {
    variant: 'peringatan',
    title: 'Token jawaban habis',
  },
  AI_TIMEOUT: {
    variant: 'peringatan',
    title: 'AI terlalu lama merespons',
  },
  AI_UNREACHABLE: {
    variant: 'error',
    title: 'Layanan AI tidak terjangkau',
  },
  AI_UPSTREAM_ERROR: {
    variant: 'error',
    title: 'Layanan AI bermasalah',
  },
  AI_NOT_CONFIGURED: {
    variant: 'error',
    title: 'Asisten AI belum aktif',
    canRetry: false,
  },
}

const DEFAULT_TEXT =
  'Gagal mendapatkan balasan dari AI. Silakan coba lagi.'

export function getChatErrorInfo(error, isOnline) {
  // Internet di perangkat user terputus
  if (!isOnline) {
    return {
      variant: 'offline',
      title: 'Tidak ada koneksi internet',
      text: 'Periksa Wi-Fi atau data seluler, lalu coba lagi.',
      canRetry: true,
    }
  }

  // Internet ada, tetapi backend tidak bisa dihubungi
  if (error?.status === 0) {
    return {
      variant: 'error',
      title: 'Server tidak dapat dihubungi',
      text: 'Server aplikasi sedang tidak aktif atau bermasalah. Coba lagi beberapa saat lagi.',
      canRetry: true,
    }
  }

  const byCode = ALERT_BY_CODE[error?.code]
  if (byCode) {
    return {
      canRetry: true,
      ...byCode,
      text: error.message,
    }
  }

  if (error?.status === 429) {
    return {
      variant: 'peringatan',
      title: 'Terlalu banyak pertanyaan',
      text: error.message,
      canRetry: true,
    }
  }

  if (error?.status === 401) {
    return {
      variant: 'error',
      title: 'Sesi berakhir',
      text: 'Silakan login kembali untuk memakai Asisten AI.',
      canRetry: false,
    }
  }

  // Pertanyaan ditolak validasi (misalnya terlalu panjang): mengulang
  // pertanyaan yang sama pasti gagal lagi, jadi tanpa tombol "Coba lagi"
  if (error?.status === 400) {
    return {
      variant: 'peringatan',
      title: 'Pertanyaan tidak valid',
      text: error.message,
      canRetry: false,
    }
  }

  return {
    variant: 'error',
    title: 'Gagal mendapatkan balasan',
    text: error?.message || DEFAULT_TEXT,
    canRetry: true,
  }
}
