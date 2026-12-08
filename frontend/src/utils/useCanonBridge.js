import { computed, ref } from 'vue'

export const DEFAULT_CAMERA_BRIDGE_URL = (
  import.meta.env?.VITE_CAMERA_BRIDGE_URL ||
  'http://127.0.0.1:4001'
).replace(/\/+$/, '')

export class CanonBridgeError extends Error {
  constructor(message, status = 0) {
    super(message)
    this.name = 'CanonBridgeError'
    this.status = status
  }
}

export function formatCanonBridgeError(status, serverMessage) {
  if (status === 409) {
    return 'Pemotretan lain sedang berjalan di kamera Canon. Tunggu sebentar lalu coba lagi.'
  }
  if (status === 503) {
    return 'Kamera Canon tidak terhubung. Periksa kabel USB atau kembali ke webcam.'
  }
  if (status === 0) {
    return 'Bridge kamera Canon tidak dapat dihubungi. Pastikan aplikasi Prithalize Cam berjalan atau kembali ke webcam.'
  }
  return (
    serverMessage ||
    `Pemotretan Canon gagal dengan kode HTTP ${status}.`
  )
}

export function useCanonBridge(
  bridgeUrl = DEFAULT_CAMERA_BRIDGE_URL,
) {
  const baseUrl = String(bridgeUrl || DEFAULT_CAMERA_BRIDGE_URL).replace(
    /\/+$/,
    '',
  )
  const bridgeAvailable = ref(false)
  const bridgeStatus = ref(null)
  const isCapturingCanon = ref(false)
  const lastBridgeError = ref(null)
  let probeController = null
  let captureController = null

  const canonConnected = computed(
    () =>
      bridgeAvailable.value &&
      bridgeStatus.value?.camera === 'connected',
  )

  const liveStreamUrl = computed(() => `${baseUrl}/live`)

  function abortRequests() {
    if (probeController) {
      probeController.abort()
      probeController = null
    }
    if (captureController) {
      captureController.abort()
      captureController = null
    }
  }

  // Probe gagal bukan error untuk pengunjung biasa tanpa aplikasi desktop.
  async function probeStatus(timeoutMs = 1200) {
    if (probeController) {
      probeController.abort()
    }
    const controller = new AbortController()
    probeController = controller
    const timer = setTimeout(
      () => controller.abort(),
      timeoutMs,
    )
    try {
      const res = await fetch(`${baseUrl}/status`, {
        method: 'GET',
        signal: controller.signal,
      })
      if (!res.ok) {
        bridgeAvailable.value = false
        bridgeStatus.value = null
        return null
      }
      const data = await res.json()
      bridgeAvailable.value = true
      bridgeStatus.value = data
      lastBridgeError.value = data?.error ?? null
      return data
    } catch {
      bridgeAvailable.value = false
      bridgeStatus.value = null
      return null
    } finally {
      clearTimeout(timer)
      if (probeController === controller) {
        probeController = null
      }
    }
  }

  async function captureCanonPhoto() {
    if (captureController) {
      captureController.abort()
    }
    const controller = new AbortController()
    captureController = controller
    isCapturingCanon.value = true
    lastBridgeError.value = null
    try {
      let res
      try {
        res = await fetch(`${baseUrl}/capture.jpg`, {
          method: 'POST',
          signal: controller.signal,
        })
      } catch (err) {
        if (controller.signal.aborted || err?.name === 'AbortError') {
          const abortErr = new Error('Pemotretan Canon dibatalkan.')
          abortErr.name = 'AbortError'
          throw abortErr
        }
        throw new CanonBridgeError(
          formatCanonBridgeError(0),
          0,
        )
      }

      if (!res.ok) {
        const errBody = await res.json().catch(() => null)
        const msg = formatCanonBridgeError(
          res.status,
          errBody?.error,
        )
        throw new CanonBridgeError(msg, res.status)
      }

      const blob = await res.blob()
      const width = Number(
        res.headers.get('X-Image-Width') ?? 0,
      )
      const height = Number(
        res.headers.get('X-Image-Height') ?? 0,
      )
      const filename =
        res.headers.get('X-Capture-Filename') ||
        'capture.jpg'

      return { blob, width, height, filename }
    } catch (err) {
      if (err?.name !== 'AbortError') {
        const msg =
          err instanceof Error
            ? err.message
            : 'Pemotretan kamera Canon gagal.'
        lastBridgeError.value = msg
      }
      throw err
    } finally {
      if (captureController === controller) {
        captureController = null
      }
      isCapturingCanon.value = false
    }
  }

  return {
    bridgeAvailable,
    bridgeStatus,
    canonConnected,
    isCapturingCanon,
    lastBridgeError,
    liveStreamUrl,
    probeStatus,
    captureCanonPhoto,
    abortRequests,
  }
}
