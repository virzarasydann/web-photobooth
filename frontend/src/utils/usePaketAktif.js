import { ref, onMounted } from 'vue'
import { fetchPackages } from './packagesApi.js'

export function usePaketAktif() {
  const paket = ref([])
  const loading = ref(true)
  const error = ref('')

  async function muat() {
    loading.value = true
    error.value = ''

    try {
      const hasil = await fetchPackages()
      paket.value = [...(hasil?.data ?? [])].sort(
        (a, b) => a.harga - b.harga,
      )
    } catch (err) {
      error.value =
        err?.message ||
        'Data paket gagal dimuat. Periksa koneksi lalu coba lagi.'
    } finally {
      loading.value = false
    }
  }

  onMounted(muat)

  return { paket, loading, error, muat }
}
