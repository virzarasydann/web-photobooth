<template>
  <div
    class="mx-auto flex max-w-6xl flex-col gap-5 p-4 sm:p-6 font-sans text-[#153A2B]"
  >
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <p
          class="mb-1 text-xs font-semibold tracking-[0.15em] text-[#7E3300] uppercase"
        >
          Preview Template
        </p>
        <h1 class="text-xl font-extrabold sm:text-2xl">
          {{ template?.name || 'Pratinjau Template' }}
        </h1>
      </div>

      <RouterLink
        to="/editor"
        data-testid="preview-back-editor"
        class="inline-flex min-h-[40px] items-center gap-2 rounded-lg border-2 border-[#153A2B] bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-[#153A2B] hover:bg-[#E6F0EB] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#153A2B] transition-colors no-underline cursor-pointer"
      >
        <svg
          class="h-4 w-4 shrink-0"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          stroke-width="2"
          aria-hidden="true"
        >
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            d="M15.75 19.5 8.25 12l7.5-7.5"
          />
        </svg>
        <span>Kembali ke Studio Editor</span>
      </RouterLink>
    </div>

    <section
      v-if="status === 'loading'"
      role="status"
      data-testid="template-preview-loading"
      class="flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-[#153A2B] bg-white p-10 text-center shadow-[4px_4px_0_#153A2B]"
    >
      <span
        class="h-8 w-8 rounded-full border-2 border-[#dce8e2] border-t-[#153A2B] animate-spin motion-reduce:animate-none"
        aria-hidden="true"
      ></span>
      <p class="text-sm font-semibold">Memuat preview template...</p>
    </section>

    <section
      v-else-if="status === 'error'"
      role="alert"
      data-testid="template-preview-error"
      class="flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-[#B42318] bg-[#FDECEA] p-8 text-center"
    >
      <p class="text-sm font-semibold text-[#B42318]">
        {{ errorMessage }}
      </p>
      <button
        type="button"
        @click="muatTemplate"
        class="min-h-[40px] rounded-lg border-2 border-[#153A2B] bg-white px-4 py-2 text-xs font-semibold text-[#153A2B] hover:bg-[#FCC046] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#153A2B] cursor-pointer"
      >
        Coba Lagi
      </button>
    </section>

    <div
      v-else-if="status === 'ready' && template"
      data-testid="template-preview-ready"
      class="grid grid-cols-1 items-start gap-6 lg:grid-cols-3"
    >
      <div
        class="flex min-h-[360px] items-center justify-center rounded-xl border-2 border-[#153A2B] bg-[#FBF7EC] bg-[radial-gradient(#d8d0b8_1px,transparent_1px)] bg-[length:16px_16px] p-4 shadow-[4px_4px_0_#153A2B] lg:col-span-2"
      >
        <div
          v-if="gambarGagal"
          role="alert"
          class="flex flex-col items-center gap-3 py-8 text-center"
        >
          <p class="text-sm font-semibold text-[#B42318]">
            Gambar template gagal dimuat.
          </p>
          <button
            type="button"
            @click="muatTemplate"
            class="min-h-[40px] rounded-lg border-2 border-[#153A2B] bg-white px-4 py-2 text-xs font-semibold text-[#153A2B] hover:bg-[#FCC046] cursor-pointer"
          >
            Coba Lagi
          </button>
        </div>

        <div v-else class="relative mx-auto w-fit max-w-full">
          <div
            v-if="gambarMemuat"
            role="status"
            class="flex min-h-[240px] min-w-[200px] flex-col items-center justify-center gap-2 rounded-lg border border-[#dce8e2] bg-white px-6 py-8 text-center"
          >
            <span
              class="h-7 w-7 rounded-full border-2 border-[#dce8e2] border-t-[#153A2B] animate-spin motion-reduce:animate-none"
              aria-hidden="true"
            ></span>
            <span class="text-xs font-semibold text-[#5b6b64]">
              Memuat gambar template...
            </span>
          </div>

          <img
            v-show="!gambarMemuat"
            ref="imgRef"
            :src="template.backgroundUrl"
            :alt="template.name"
            fetchpriority="high"
            decoding="async"
            data-testid="template-preview-img"
            class="block max-h-[75dvh] w-auto max-w-full rounded border border-[#dce8e2] bg-white shadow-md"
            @load="gambarSelesaiDimuat"
            @error="gambarGagalDimuat"
          />

          <div v-if="!gambarMemuat && lebarAsli > 0">
            <div
              v-for="(s, i) in template.slotsConfig"
              :key="i"
              data-testid="template-preview-slot"
              class="pointer-events-none absolute flex items-center justify-center border-2 border-[#153A2B] bg-[#FCC046]/50 text-xs font-bold text-[#153A2B]"
              :class="s.shape === 'circle' ? 'rounded-full' : ''"
              :style="{
                left: (s.x / lebarAsli) * 100 + '%',
                top: (s.y / tinggiAsli) * 100 + '%',
                width: (s.width / lebarAsli) * 100 + '%',
                height: (s.height / tinggiAsli) * 100 + '%',
              }"
            >
              {{ s.slotIndex }}
            </div>
          </div>
        </div>
      </div>

      <aside
        class="flex flex-col gap-4 rounded-xl border-2 border-[#153A2B] bg-white p-5 shadow-[4px_4px_0_#153A2B]"
      >
        <div>
          <h2 class="border-b-2 border-[#153A2B]/15 pb-2 font-bold">
            Detail Template
          </h2>
          <dl class="mt-3 flex flex-col gap-2 text-xs">
            <div v-if="template.description" class="flex flex-col">
              <dt class="text-[#5b6b64]">Deskripsi</dt>
              <dd class="font-semibold text-[#153A2B]">
                {{ template.description }}
              </dd>
            </div>
            <div class="flex justify-between gap-2 border-t border-[#dce8e2] pt-2">
              <dt class="text-[#5b6b64]">Jumlah Slot</dt>
              <dd class="font-semibold">{{ template.slot }} slot</dd>
            </div>
            <div class="flex justify-between gap-2 border-t border-[#dce8e2] pt-2">
              <dt class="text-[#5b6b64]">Status</dt>
              <dd class="font-semibold uppercase">{{ template.status }}</dd>
            </div>
            <div class="flex justify-between gap-2 border-t border-[#dce8e2] pt-2">
              <dt class="text-[#5b6b64]">Akses</dt>
              <dd class="font-semibold uppercase">{{ template.accessLevel }}</dd>
            </div>
            <div
              v-if="lebarAsli > 0 && tinggiAsli > 0"
              class="flex justify-between gap-2 border-t border-[#dce8e2] pt-2"
            >
              <dt class="text-[#5b6b64]">Resolusi Asli</dt>
              <dd class="font-mono font-semibold">
                {{ lebarAsli }} × {{ tinggiAsli }} px
              </dd>
            </div>
          </dl>
        </div>

        <div>
          <h2 class="border-b-2 border-[#153A2B]/15 pb-2 font-bold">
            Posisi Slot ({{ template.slotsConfig.length }})
          </h2>
          <p
            v-if="template.slotsConfig.length === 0"
            class="mt-2 text-xs text-[#5b6b64]"
          >
            Template ini belum punya data posisi slot.
          </p>
          <ul
            v-else
            class="mt-2 flex max-h-[260px] flex-col gap-1.5 overflow-y-auto text-xs"
          >
            <li
              v-for="(s, idx) in template.slotsConfig"
              :key="idx"
              class="rounded-lg border border-[#dce8e2] bg-[#FBF7EC] px-3 py-2"
            >
              <span class="font-bold">
                Slot {{ s.slotIndex || idx + 1 }} ·
                {{ s.shape === 'circle' ? 'Bulat' : 'Kotak' }}
              </span>
              <p class="mt-0.5 font-mono text-[#5b6b64]">
                x {{ s.x }} · y {{ s.y }} · {{ s.width }}×{{ s.height }}
              </p>
            </li>
          </ul>
        </div>

        <a
          v-if="template.backgroundUrl"
          :href="template.backgroundUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="inline-flex min-h-[42px] items-center justify-center rounded-lg border-2 border-[#153A2B] bg-[#FCC046] px-4 py-2 text-xs font-bold text-[#153A2B] hover:bg-[#f5b52f] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#153A2B] transition-colors no-underline cursor-pointer"
        >
          Buka Gambar Asli
        </a>
      </aside>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { fetchTemplateById } from '@/utils/templatesApi.js'

const route = useRoute()

const status = ref('loading')
const template = ref(null)
const errorMessage = ref('')
const gambarMemuat = ref(true)
const gambarGagal = ref(false)
const lebarAsli = ref(0)
const tinggiAsli = ref(0)
const imgRef = ref(null)

let loadId = 0

const templateId = computed(() => String(route.params.id || '').trim())

const gambarSelesaiDimuat = (e) => {
  const el = e?.target || imgRef.value
  if (el) {
    lebarAsli.value = el.naturalWidth || 0
    tinggiAsli.value = el.naturalHeight || 0
  }
  gambarMemuat.value = false
  gambarGagal.value = false
}

const gambarGagalDimuat = () => {
  gambarMemuat.value = false
  gambarGagal.value = true
}

const muatTemplate = async () => {
  const myLoadId = ++loadId
  const id = templateId.value

  status.value = 'loading'
  template.value = null
  errorMessage.value = ''
  gambarMemuat.value = true
  gambarGagal.value = false
  lebarAsli.value = 0
  tinggiAsli.value = 0

  if (!id) {
    status.value = 'error'
    errorMessage.value = 'ID template tidak valid.'
    return
  }

  try {
    const data = await fetchTemplateById(id)
    if (myLoadId !== loadId) return
    if (!data) {
      status.value = 'error'
      errorMessage.value = 'Template tidak ditemukan.'
      return
    }
    template.value = data
    status.value = 'ready'
    await nextTick()
    if (
      myLoadId === loadId &&
      imgRef.value?.complete &&
      imgRef.value?.naturalWidth > 0
    ) {
      gambarSelesaiDimuat({ target: imgRef.value })
    }
  } catch (err) {
    if (myLoadId !== loadId) return
    status.value = 'error'
    errorMessage.value =
      err?.message || 'Gagal memuat detail template. Periksa koneksi lalu coba lagi.'
  }
}

onMounted(() => {
  muatTemplate()
})

watch(templateId, () => {
  muatTemplate()
})
</script>
