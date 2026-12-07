import { ref, onMounted } from 'vue'
import { fetchCurrentUser } from './authApi.js'

// Mengambil data user yang sedang login dari GET /auth/me.
export function useCurrentUser() {
  const user = ref(null)
  const loading = ref(true)
  const error = ref('')

  async function muat() {
    loading.value = true
    error.value = ''

    try {
      user.value = await fetchCurrentUser()
    } catch (err) {
      error.value = err.message
    } finally {
      loading.value = false
    }
  }

  onMounted(muat)

  return { user, loading, error, muat }
}
