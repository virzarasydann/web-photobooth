<script setup>
import '@/assets/role/style.css'

defineProps({
  aktif: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false },
  label: { type: String, default: '' },
})

defineEmits(['ubah'])
</script>

<template>
  <div class="wrapper-toggle inline-block w-20">
    <input
      class="cursor-pointer disabled:cursor-wait"
      type="checkbox"
      :checked="aktif"
      :disabled="disabled"
      :aria-label="label || undefined"
      @change="$emit('ubah', $event.target.checked)"
    />
  </div>
</template>
