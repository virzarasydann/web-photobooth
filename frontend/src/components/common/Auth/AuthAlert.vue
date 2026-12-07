<script setup>
// Pesan umum form auth (error dari server, info, atau sukses).
// Ruangnya selalu disediakan supaya tata letak tidak bergeser.
defineProps({
  message: { type: String, default: '' },
  variant: {
    type: String,
    default: 'error',
    validator: (value) =>
      ['error', 'success', 'info'].includes(value),
  },
})

const variantClasses = {
  error: 'text-white',
  success: 'text-[#c8f0d4]',
  info: 'text-[#fff1c2]',
}
</script>

<template>
  <p
    class="mt-3 min-h-[1.25rem] text-[0.8rem] font-medium transition-opacity duration-200"
    :class="[
      variantClasses[variant],
      message ? 'opacity-100' : 'opacity-0',
    ]"
    role="alert"
  >
    {{ message }}
  </p>
</template>
