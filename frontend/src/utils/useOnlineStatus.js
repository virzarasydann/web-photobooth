import { onMounted, onUnmounted, ref } from 'vue'

// Status koneksi internet browser (online/offline).
// Berubah otomatis saat Wi-Fi/data seluler terputus atau tersambung lagi.
export function useOnlineStatus() {
  const isOnline = ref(navigator.onLine)

  function perbarui() {
    isOnline.value = navigator.onLine
  }

  onMounted(() => {
    window.addEventListener('online', perbarui)
    window.addEventListener('offline', perbarui)
  })

  onUnmounted(() => {
    window.removeEventListener('online', perbarui)
    window.removeEventListener('offline', perbarui)
  })

  return { isOnline }
}
