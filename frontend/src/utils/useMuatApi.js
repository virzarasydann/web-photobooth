import { ref, onMounted } from 'vue'

export function useMuatApi(
  ambil,
  pesanGagal = 'Data gagal dimuat. Periksa koneksi lalu coba lagi.',
) {
  const data = ref([])
  const loading = ref(true)
  const error = ref('')

  async function muat() {
    loading.value = true
    error.value = ''

    try {
      data.value = await ambil()
    } catch (err) {
      error.value = err?.message || pesanGagal
    } finally {
      loading.value = false
    }
  }

  onMounted(muat)

  return { data, loading, error, muat }
}
