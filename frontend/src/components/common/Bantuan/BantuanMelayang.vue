<script setup>
import { ref } from 'vue'
import ChatWidget from '@/components/photobooth/ChatWidget.vue'
import IkonSvg from '@/components/common/IkonSvg.vue'

const isOpen = ref(false)
const tombolBantuan = ref(null)

function bukaChat() {
  isOpen.value = true
}

function tutupChat() {
  isOpen.value = false
}

function setelahMuncul() {
  if (!isOpen.value) {
    tombolBantuan.value?.focus()
  }
}
</script>

<template>
  <Transition
    mode="out-in"
    enter-active-class="origin-bottom-right transition duration-200 ease-out motion-reduce:transition-none"
    enter-from-class="translate-y-2 scale-75 opacity-0"
    leave-active-class="origin-bottom-right transition duration-150 ease-in motion-reduce:transition-none"
    leave-to-class="translate-y-2 scale-75 opacity-0"
    @after-enter="setelahMuncul"
  >
    <ChatWidget v-if="isOpen" @close="tutupChat" />

    <button
      v-else
      ref="tombolBantuan"
      type="button"
      class="fixed right-4 bottom-24 z-[60] flex h-14 w-14 cursor-pointer items-center justify-center rounded-full bg-[#2F523E] text-white shadow-lg transition hover:scale-105 hover:bg-[#244430] hover:shadow-xl focus-visible:ring-4 focus-visible:ring-[#2F523E]/30 focus-visible:outline-none active:scale-95 md:right-6 md:bottom-6"
      title="Buka Bantuan AI"
      aria-label="Buka Bantuan AI"
      @click="bukaChat"
    >
      <IkonSvg nama="chat" class="h-7 w-7" />
    </button>
  </Transition>
</template>
