<script setup>
import { reactive } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import AuthPageLayout from '@/components/common/Auth/AuthPageLayout.vue'
import AuthInput from '@/components/common/Auth/AuthInput.vue'
import AuthAlert from '@/components/common/Auth/AuthAlert.vue'
import AuthSubmitButton from '@/components/common/Auth/AuthSubmitButton.vue'
import { registerUser } from '@/utils/authApi.js'
import { useFormSubmit } from '@/utils/useFormSubmit.js'

const router = useRouter()

const form = reactive({
  username: '',
  email: '',
  password: '',
  confirmPassword: '',
})
const errors = reactive({
  username: '',
  email: '',
  password: '',
  confirmPassword: '',
})
const { loading, errorMessage, submit } = useFormSubmit()

function validate() {
  errors.username = ''
  errors.email = ''
  errors.password = ''
  errors.confirmPassword = ''

  const username = form.username.trim()
  if (!username) {
    errors.username = 'Username wajib diisi.'
  } else if (username.length < 3) {
    errors.username = 'Username minimal 3 karakter.'
  } else if (username.length > 20) {
    errors.username = 'Username maksimal 20 karakter.'
  }

  if (!form.email.trim()) {
    errors.email = 'Alamat email wajib diisi.'
  } else if (
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())
  ) {
    errors.email = 'Format email tidak valid.'
  }

  if (!form.password) {
    errors.password = 'Kata sandi wajib diisi.'
  } else if (form.password.length < 6) {
    errors.password = 'Kata sandi minimal 6 karakter.'
  }

  if (!form.confirmPassword) {
    errors.confirmPassword =
      'Konfirmasi kata sandi wajib diisi.'
  } else if (form.confirmPassword !== form.password) {
    errors.confirmPassword =
      'Konfirmasi kata sandi tidak sama.'
  }

  return !Object.values(errors).some(Boolean)
}

async function handleRegister() {
  if (!validate()) return

  await submit(async () => {
    await registerUser({
      name: form.username.trim(),
      email: form.email.trim(),
      password: form.password,
    })
    // Tidak auto-login: pindah ke halaman login dengan pesan sukses
    await router.push({
      name: 'login',
      query: { pesan: 'registrasi-berhasil' },
    })
  })
}
</script>

<template>
  <AuthPageLayout form-padding="md:py-12">
    <form
      class="mx-auto w-full max-w-[24rem] md:mx-0"
      novalidate
      @submit.prevent="handleRegister"
    >
      <p
        class="mb-2 text-[0.95rem] font-medium md:text-[1.05rem]"
      >
        Halo, Pengguna Baru
      </p>
      <h2
        class="m-0 text-[clamp(1.75rem,4vw,2.25rem)] leading-[1.2] font-medium"
      >
        Daftar Ke
        <span
          class="font-['Pacifico',cursive] font-normal whitespace-nowrap"
        >
          Dunia Anda
        </span>
      </h2>
      <p
        class="mt-2 mb-5 max-w-[16rem] text-[0.8rem] leading-[1.4]"
      >
        Buat akun anda untuk mulai menyimpan setiap cerita.
      </p>

      <AuthInput
        id="username"
        v-model="form.username"
        label="Username"
        autocomplete="username"
        placeholder="Masukkan Username"
        :error="errors.username"
        @update:model-value="errors.username = ''"
      />

      <AuthInput
        id="email"
        v-model="form.email"
        label="Alamat Email"
        type="email"
        autocomplete="email"
        placeholder="Masukkan Alamat Email"
        :error="errors.email"
        @update:model-value="errors.email = ''"
      />

      <AuthInput
        id="password"
        v-model="form.password"
        label="Kata Sandi"
        type="password"
        autocomplete="new-password"
        placeholder="Masukkan Kata Sandi"
        :error="errors.password"
        @update:model-value="errors.password = ''"
      />

      <AuthInput
        id="confirmPassword"
        v-model="form.confirmPassword"
        label="Konfirmasi Kata Sandi"
        type="password"
        autocomplete="new-password"
        placeholder="Ulangi Kata Sandi"
        :error="errors.confirmPassword"
        @update:model-value="errors.confirmPassword = ''"
      />

      <AuthAlert :message="errorMessage" />

      <AuthSubmitButton
        label="Daftar Sekarang"
        :loading="loading"
      />

      <p class="mt-5 mb-0 text-center text-[0.75rem]">
        Sudah memiliki akun?
        <RouterLink
          to="/login"
          class="font-semibold text-white underline-offset-2 transition-opacity duration-200 hover:underline hover:opacity-80"
        >
          Masuk
        </RouterLink>
      </p>
    </form>
  </AuthPageLayout>
</template>
