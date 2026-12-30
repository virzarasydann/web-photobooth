<script setup>
defineProps({
  pesan: { type: String, default: '' },
})
</script>

<template>
  <p
    v-if="pesan"
    role="alert"
    class="rounded-xl border border-red-200 bg-red-100 p-3 text-center text-sm font-semibold text-red-600"
  >
    {{ pesan }}
  </p>
</template>
