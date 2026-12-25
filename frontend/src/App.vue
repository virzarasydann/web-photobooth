<script setup>
import { RouterView, useRoute } from 'vue-router'
import BantuanMelayang from '@/components/common/Bantuan/BantuanMelayang.vue'

const route = useRoute()
</script>

<template>
  <RouterView />

  <BantuanMelayang v-if="route.meta.bantuanPublik" />
</template>
