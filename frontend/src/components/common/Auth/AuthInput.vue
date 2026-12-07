<script setup>
import { computed, ref } from 'vue'

// Input form auth: label terhubung ke input, pesan error dibaca
// screen reader, dan tombol Lihat/Tutup untuk password.
const props = defineProps({
  id: { type: String, required: true },
  label: { type: String, required: true },
  type: { type: String, default: 'text' },
  autocomplete: { type: String, default: 'off' },
  placeholder: { type: String, default: '' },
  // null = tidak menampilkan baris pesan error di bawah input
  error: { type: String, default: null },
})

const model = defineModel({ type: String, default: '' })

const showPassword = ref(false)
const isPassword = computed(() => props.type === 'password')
const inputType = computed(() =>
  isPassword.value && showPassword.value
    ? 'text'
    : props.type,
)
const errorId = computed(() => `${props.id}-error`)
const toggleLabel = computed(
  () =>
    `${showPassword.value ? 'Sembunyikan' : 'Tampilkan'} ${props.label.toLowerCase()}`,
)

const inputClass =
  'w-full rounded-[0.9rem] border-2 border-transparent bg-[#d9d9d9] px-4 py-3 text-[0.9rem] text-[#111] outline-none transition-all duration-200 placeholder:text-[#7a7a7a] focus:border-[#fcc453] focus:bg-white focus:shadow-[0_0_0_4px_rgba(252,196,83,0.35)]'
const inputErrorClass = '!border-[#8b1e0f]'
</script>

<template>
  <div>
    <label
      :for="id"
      class="mb-1 block text-[0.8rem] font-medium"
    >
      {{ label }}
    </label>
    <div class="relative">
      <input
        :id="id"
        v-model="model"
        :type="inputType"
        :autocomplete="autocomplete"
        :placeholder="placeholder"
        :aria-invalid="error ? 'true' : 'false'"
        :aria-describedby="error ? errorId : undefined"
        :class="[
          inputClass,
          isPassword && 'pr-16',
          error && inputErrorClass,
        ]"
      />
      <button
        v-if="isPassword"
        type="button"
        class="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer rounded-md px-2 py-1 text-[0.75rem] font-medium text-[#555] transition-colors duration-200 hover:text-black"
        :aria-label="toggleLabel"
        @click="showPassword = !showPassword"
      >
        {{ showPassword ? 'Tutup' : 'Lihat' }}
      </button>
    </div>
    <p
      v-if="error !== null"
      :id="errorId"
      class="mt-1 mb-1 min-h-[1.1rem] text-[0.75rem] font-medium text-[#fff1c2]"
      role="alert"
    >
      {{ error }}
    </p>
  </div>
</template>
