<script setup>
// Tombol kirim form auth: otomatis disabled & "Memproses..." saat loading.
defineProps({
  label: { type: String, required: true },
  loading: { type: Boolean, default: false },
})
</script>

<template>
  <div class="mt-3 text-center">
    <button
      type="submit"
      :disabled="loading"
      :aria-busy="loading ? 'true' : 'false'"
      class="inline-flex h-12 min-w-[11rem] cursor-pointer items-center justify-center rounded-[0.9rem] border-0 bg-[#fcc453] px-8 text-[0.95rem] font-medium text-black shadow-[0_4px_10px_rgba(0,0,0,0.2)] transition-all duration-200 ease-[ease] hover:-translate-y-0.5 hover:shadow-[0_8px_16px_rgba(0,0,0,0.25)] active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:translate-y-0"
    >
      {{ loading ? 'Memproses...' : label }}
    </button>
  </div>
</template>
