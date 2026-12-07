<script setup>
import { onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'

// Kerangka halaman login & register: panel kiri sama persis,
// form di panel kanan dikirim lewat slot.
defineProps({
  // Padding vertikal panel form di layar md ke atas
  formPadding: {
    type: String,
    default: 'md:py-16',
  },
})

const ready = ref(false)

onMounted(() => {
  requestAnimationFrame(() => {
    ready.value = true
  })
})
</script>

<template>
  <div
    class="grid min-h-svh grid-cols-1 font-['Poppins',sans-serif] md:grid-cols-2"
  >
    <section
      class="relative flex flex-col justify-center bg-[#cccccc] px-8 pt-16 pb-10 text-center transition-all duration-700 ease-out md:px-12 md:py-16 md:text-start min-[75rem]:px-20"
      :class="
        ready
          ? 'translate-y-0 opacity-100'
          : '-translate-y-3 opacity-0'
      "
    >
      <RouterLink
        to="/"
        class="absolute top-5 left-6 text-[0.8rem] font-medium text-[#2f5440] no-underline transition-opacity duration-200 hover:opacity-70"
      >
        &larr; Beranda
      </RouterLink>

      <div class="mx-auto w-full max-w-[26rem] md:mx-0">
        <p
          class="mb-4 text-[0.95rem] font-medium text-[#2f5440] md:mb-6 md:text-[1.05rem]"
        >
          Ruang Kenangan Anda
        </p>
        <h1
          class="m-0 text-[clamp(2rem,5vw,3rem)] leading-[1.15] font-bold text-black"
        >
          Simpan Setiap
          <span
            class="mt-1 block font-['Pacifico',cursive] font-normal"
          >
            Cerita Ajaib.
          </span>
        </h1>
        <p
          class="mx-auto mt-4 max-w-[20rem] text-[0.9rem] leading-[1.5] font-medium text-[#2f5440] md:mx-0 md:mt-6 md:text-[1rem]"
        >
          Masuk untuk akses template lebih luas, mengatur
          sesi dan banyak hal.
        </p>
      </div>
    </section>

    <section
      class="flex flex-col justify-center bg-[#2F523E] px-8 py-10 text-white transition-all duration-700 ease-out md:px-12 min-[75rem]:px-20"
      :class="[
        formPadding,
        ready
          ? 'translate-y-0 opacity-100'
          : 'translate-y-3 opacity-0',
      ]"
    >
      <slot />
    </section>
  </div>
</template>
