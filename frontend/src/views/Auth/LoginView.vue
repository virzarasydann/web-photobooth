<script setup>
import { computed, reactive } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import AuthPageLayout from '@/components/common/Auth/AuthPageLayout.vue'
import AuthInput from '@/components/common/Auth/AuthInput.vue'
import AuthAlert from '@/components/common/Auth/AuthAlert.vue'
import AuthSubmitButton from '@/components/common/Auth/AuthSubmitButton.vue'
import { loginUser } from '@/utils/authApi.js'
import {
  getHomeByRole,
  saveToken,
} from '@/utils/authToken.js'
import { useFormSubmit } from '@/utils/useFormSubmit.js'
import { canAccessRoute } from '@/router/authGuard.js'
import { LOGIN_MESSAGES } from '@/config/authConfig.js'

const router = useRouter()
const route = useRoute()

const form = reactive({ email: '', password: '' })
const { loading, errorMessage, submit } = useFormSubmit()

// Error login lebih diutamakan daripada pesan dari ?pesan=...
const alert = computed(() => {
  if (errorMessage.value) {
    return { text: errorMessage.value, variant: 'error' }
  }
  return (
    LOGIN_MESSAGES[route.query.pesan] ?? {
      text: '',
      variant: 'error',
    }
  )
})

// Kembali ke halaman yang tadi dituju (kalau role-nya boleh),
// kalau tidak ada → halaman utama sesuai role.
function getRedirectTarget(role) {
  const redirect = route.query.redirect
  const isInternalPath =
    typeof redirect === 'string' &&
    redirect.startsWith('/') &&
    !redirect.startsWith('//')

  if (isInternalPath) {
    const target = router.resolve(redirect)
    if (
      target.matched.length &&
      canAccessRoute(target, role)
    ) {
      return target.fullPath
    }
  }
  return getHomeByRole(role)
}

async function handleLogin() {
  if (!form.email.trim() || !form.password) {
    errorMessage.value = 'Email dan password wajib diisi.'
    return
  }

  await submit(async () => {
    const result = await loginUser({
      email: form.email.trim(),
      password: form.password,
    })
    saveToken(result.access_token)
    await router.replace(
      getRedirectTarget(result.user.role),
    )
  })
}
</script>

<template>
  <AuthPageLayout>
    <form
      class="mx-auto w-full max-w-[24rem] md:mx-0"
      novalidate
      @submit.prevent="handleLogin"
    >
      <p
        class="mb-2 text-[0.95rem] font-medium md:text-[1.05rem]"
      >
        Selamat Datang Kembali
      </p>
      <h2
        class="m-0 text-[clamp(1.75rem,4vw,2.25rem)] leading-[1.2] font-medium"
      >
        Masuk Ke
        <span
          class="font-['Pacifico',cursive] font-normal whitespace-nowrap"
        >
          Dunia Anda
        </span>
      </h2>
      <p
        class="mt-2 mb-6 max-w-[16rem] text-[0.8rem] leading-[1.4]"
      >
        Masukkan detail akun anda untuk melanjutkan cerita.
      </p>

      <AuthInput
        id="email"
        v-model="form.email"
        label="Email"
        type="email"
        autocomplete="email"
        placeholder="Masukkan Email"
      />

      <AuthInput
        id="password"
        v-model="form.password"
        class="mt-4"
        label="Password"
        type="password"
        autocomplete="current-password"
        placeholder="Masukkan Password"
      />

      <AuthAlert
        :message="alert.text"
        :variant="alert.variant"
      />

      <AuthSubmitButton
        label="Masuk Sekarang"
        :loading="loading"
      />

      <p class="mt-6 mb-0 text-center text-[0.75rem]">
        Belum memiliki akun?
        <RouterLink
          to="/register"
          class="font-semibold text-white underline-offset-2 transition-opacity duration-200 hover:underline hover:opacity-80"
        >
          Daftar gratis
        </RouterLink>
      </p>
    </form>
  </AuthPageLayout>
</template>
