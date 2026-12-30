<script setup>
import IkonSvg from '@/components/common/IkonSvg.vue'
</script>

<template>
  <button
    type="button"
    class="flex max-w-fit cursor-pointer items-center gap-1 rounded-2xl border border-gray-700 bg-white px-2 py-1 text-xs text-black"
  >
    <IkonSvg nama="pensil" :tebal="1.5" class="size-4" />
    <span><slot>Edit</slot></span>
  </button>
</template>
