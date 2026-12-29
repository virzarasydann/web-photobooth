<script setup>
defineProps({
  tag: {
    type: String,
    default: 'div',
  },
})
</script>

<template>
  <component
    :is="tag"
    class="rounded-xl border-2 border-[#153A2B] shadow-[4px_4px_0_#153A2B]"
  >
    <slot />
  </component>
</template>
