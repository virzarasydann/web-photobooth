import { ref } from 'vue'

// State loading & error untuk form yang memanggil API.
// Dipakai halaman login dan register.
export function useFormSubmit() {
  const loading = ref(false)
  const errorMessage = ref('')

  async function submit(action) {
    if (loading.value) return

    loading.value = true
    errorMessage.value = ''
    try {
      await action()
    } catch (error) {
      errorMessage.value =
        error.message || 'Terjadi kesalahan, coba lagi.'
    } finally {
      loading.value = false
    }
  }

  return { loading, errorMessage, submit }
}
