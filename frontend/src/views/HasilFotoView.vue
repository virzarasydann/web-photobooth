<template>
  <div class="min-h-screen bg-[#F5F6F8] text-[#1C2B22] font-sans flex flex-col">
    <header
      class="h-[56px] shrink-0 bg-white border-b border-[#DCE7E8] px-4 md:px-6 flex items-center justify-between gap-3"
    >
      <RouterLink
        to="/"
        class="no-underline shrink-0 flex items-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C2B22] rounded-lg"
      >
        <BrandLogo size="sm" />
      </RouterLink>

      <RouterLink
        to="/photobooth/guest"
        class="inline-flex items-center min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold text-[#2F523E] bg-[#F4F8F8] border border-[#DCE7E8] hover:bg-[#2F523E] hover:text-white active:bg-[#244030] active:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C2B22] transition-colors no-underline cursor-pointer"
      >
        Buka Photobooth
      </RouterLink>
    </header>

    <main
      class="flex-1 w-full max-w-2xl mx-auto px-4 py-5 sm:py-8 flex flex-col items-center justify-center"
    >
      <section
        v-if="status === 'loading'"
        role="status"
        class="w-full max-w-md bg-white border border-[#DCE7E8] rounded-2xl p-8 flex flex-col items-center text-center gap-3"
      >
        <span
          class="w-8 h-8 rounded-full border-2 border-[#DCE7E8] border-t-[#2F523E] animate-spin motion-reduce:animate-none"
          aria-hidden="true"
        ></span>
        <p class="text-sm font-semibold text-[#1C2B22]">
          Memuat hasil foto...
        </p>
      </section>

      <section
        v-else-if="status === 'not_found'"
        data-testid="hasil-not-found"
        class="w-full max-w-md bg-white border border-[#DCE7E8] rounded-2xl p-6 sm:p-8 flex flex-col items-center text-center gap-3"
      >
        <h1 class="text-lg font-bold text-[#1C2B22]">
          Tautan foto tidak ditemukan
        </h1>
        <p class="text-sm text-[#4B5563] leading-relaxed">
          Periksa kembali kode QR atau tautan yang Anda buka.
        </p>
        <RouterLink
          to="/"
          class="mt-2 inline-flex items-center justify-center min-h-[44px] px-4 py-2.5 rounded-xl text-xs font-semibold text-[#2F523E] bg-white border border-[#2F523E] hover:bg-[#2F523E] hover:text-white active:bg-[#244030] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C2B22] transition-colors no-underline cursor-pointer"
        >
          Kembali ke Beranda
        </RouterLink>
      </section>

      <section
        v-else-if="status === 'expired'"
        data-testid="hasil-expired"
        class="w-full max-w-md bg-white border border-[#DCE7E8] rounded-2xl p-6 sm:p-8 flex flex-col items-center text-center gap-3"
      >
        <h1 class="text-lg font-bold text-[#1C2B22]">
          Tautan foto sudah kedaluwarsa
        </h1>
        <p class="text-sm text-[#4B5563] leading-relaxed">
          Tautan hasil photobooth berlaku selama 30 hari sejak foto dibuat.
        </p>
        <RouterLink
          to="/"
          class="mt-2 inline-flex items-center justify-center min-h-[44px] px-4 py-2.5 rounded-xl text-xs font-semibold text-[#2F523E] bg-white border border-[#2F523E] hover:bg-[#2F523E] hover:text-white active:bg-[#244030] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C2B22] transition-colors no-underline cursor-pointer"
        >
          Kembali ke Beranda
        </RouterLink>
      </section>

      <section
        v-else-if="status === 'error'"
        role="alert"
        data-testid="hasil-error"
        class="w-full max-w-md bg-white border border-[#DCE7E8] rounded-2xl p-6 sm:p-8 flex flex-col items-center text-center gap-3"
      >
        <h1 class="text-lg font-bold text-[#1C2B22]">Gagal memuat foto</h1>
        <p class="text-sm text-[#4B5563] leading-relaxed">
          {{ errorMessage }}
        </p>
        <button
          type="button"
          @click="muatHasil"
          class="mt-2 inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-xl text-xs font-semibold text-white bg-[#2F523E] hover:bg-[#244030] active:bg-[#1B3124] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C2B22] transition-colors cursor-pointer"
        >
          Coba Lagi
        </button>
      </section>

      <section
        v-else-if="status === 'ready' && metadata"
        data-testid="hasil-ready"
        class="w-full flex flex-col items-center gap-4"
      >
        <div
          class="relative w-full min-h-[260px] bg-white border border-[#DCE7E8] rounded-2xl p-3 sm:p-4 flex items-center justify-center"
        >
          <div
            v-if="gambarGagal"
            role="alert"
            class="py-10 px-4 flex flex-col items-center text-center gap-3"
          >
            <p class="text-sm font-semibold text-[#B91C1C]">
              File gambar gagal dimuat. Periksa koneksi lalu coba lagi.
            </p>
            <button
              type="button"
              @click="muatHasil"
              class="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-xl text-xs font-semibold text-white bg-[#2F523E] hover:bg-[#244030] active:bg-[#1B3124] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C2B22] transition-colors cursor-pointer"
            >
              Coba Lagi
            </button>
          </div>
          <template v-else>
            <div
              v-if="gambarMemuat"
              role="status"
              data-testid="hasil-preview-loading"
              class="absolute inset-0 flex flex-col items-center justify-center gap-2.5 bg-white/95 rounded-2xl pointer-events-none"
            >
              <span
                class="w-7 h-7 rounded-full border-2 border-[#DCE7E8] border-t-[#2F523E] animate-spin motion-reduce:animate-none"
                aria-hidden="true"
              ></span>
              <p class="text-xs font-medium text-[#4B5563]">
                Memuat pratinjau...
              </p>
            </div>
            <img
              ref="previewImgRef"
              :key="imageKey"
              :src="previewUrl"
              :alt="altFoto"
              :width="previewWidth || undefined"
              :height="previewHeight || undefined"
              fetchpriority="high"
              decoding="async"
              data-testid="hasil-preview-img"
              :class="[
                'max-h-[68dvh] w-auto max-w-full object-contain block transition-opacity duration-200 motion-reduce:transition-none',
                gambarMemuat ? 'opacity-0' : 'opacity-100',
              ]"
              @error="onGambarError"
              @load="onGambarLoad"
            />
          </template>
        </div>

        <div
          v-if="!gambarGagal"
          class="w-full bg-white border border-[#DCE7E8] rounded-2xl p-4 sm:p-5 flex flex-col gap-3.5"
        >
          <div class="flex flex-col gap-1">
            <h1 class="text-base sm:text-lg font-bold text-[#1C2B22]">
              {{ judulFoto }}
            </h1>
            <p v-if="metadata.hasCompressed" class="text-xs text-[#4B5563] leading-relaxed">
              Pratinjau memakai versi kompres agar cepat dimuat. Pilih ukuran unduhan di bawah.
            </p>
          </div>

          <div
            :class="[
              'grid gap-3',
              tampilDuaTombol ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1',
            ]"
          >
            <a
              v-if="metadata.hasCompressed"
              :href="downloadCompressedUrl"
              download="photobooth-hasil-kompres.jpg"
              data-testid="hasil-download-compressed-btn"
              class="min-h-[56px] px-4 py-3 rounded-xl text-white bg-[#2F523E] border-2 border-transparent hover:bg-[#244030] active:bg-[#1B3124] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C2B22] transition-colors flex items-center justify-center gap-2.5 no-underline cursor-pointer"
            >
              <svg
                class="w-4 h-4 shrink-0"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                stroke-width="2"
                aria-hidden="true"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3"
                />
              </svg>
              <span class="flex flex-col items-start text-left">
                <span class="text-sm font-semibold leading-tight">
                  Unduh Versi Kompres
                </span>
                <span class="text-xs text-[#E6EFEA] leading-tight mt-0.5">
                  {{ labelKompres }}
                </span>
              </span>
            </a>

            <a
              v-if="hasOriginalFile"
              :href="downloadOriginalUrl"
              download="photobooth-hasil.png"
              data-testid="hasil-download-btn"
              :class="[
                'min-h-[56px] px-4 py-3 rounded-xl transition-colors flex items-center justify-center gap-2.5 no-underline cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2',
                metadata.hasCompressed
                  ? 'text-[#1C2B22] bg-white border-2 border-[#2F523E] hover:bg-[#F4F8F8] active:bg-[#E6EFEA] focus-visible:outline-[#2F523E]'
                  : 'text-white bg-[#2F523E] border-2 border-transparent hover:bg-[#244030] active:bg-[#1B3124] focus-visible:outline-[#1C2B22]',
              ]"
            >
              <svg
                class="w-4 h-4 shrink-0"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                stroke-width="2"
                aria-hidden="true"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3"
                />
              </svg>
              <span class="flex flex-col items-start text-left">
                <span class="text-sm font-semibold leading-tight">
                  Unduh Foto Asli
                </span>
                <span
                  :class="[
                    'text-xs leading-tight mt-0.5',
                    metadata.hasCompressed ? 'text-[#4B5563]' : 'text-[#E6EFEA]',
                  ]"
                >
                  {{ labelAsli }}
                </span>
              </span>
            </a>

            <button
              v-else-if="metadata.originalPending"
              type="button"
              disabled
              data-testid="hasil-original-pending-btn"
              class="min-h-[56px] px-4 py-3 rounded-xl text-[#4B5563] bg-[#F5F6F8] border-2 border-[#DCE7E8] flex items-center justify-center gap-2.5 cursor-not-allowed"
            >
              <span
                class="w-4 h-4 shrink-0 rounded-full border-2 border-[#DCE7E8] border-t-[#2F523E] animate-spin motion-reduce:animate-none"
                aria-hidden="true"
              ></span>
              <span class="flex flex-col items-start text-left">
                <span class="text-sm font-semibold text-[#1C2B22] leading-tight">
                  Menyiapkan Foto Asli...
                </span>
                <span class="text-xs text-[#4B5563] leading-tight mt-0.5">
                  PNG sedang diunggah
                </span>
              </span>
            </button>
          </div>

          <dl
            class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-3 border-t border-[#DCE7E8] text-xs"
          >
            <div
              v-if="metadata.width && metadata.height"
              class="flex flex-col"
            >
              <dt class="text-[#4B5563]">Resolusi Asli</dt>
              <dd class="font-semibold text-[#1C2B22]">
                {{ metadata.width }} × {{ metadata.height }} px
              </dd>
            </div>
            <div v-if="ukuranKompres || ukuranAsli" class="flex flex-col">
              <dt class="text-[#4B5563]">Ukuran File</dt>
              <dd class="font-semibold text-[#1C2B22]">
                <template v-if="ukuranKompres && ukuranAsli">
                  {{ ukuranKompres }} / {{ ukuranAsli }}
                </template>
                <template v-else>
                  {{ ukuranKompres || ukuranAsli }}
                </template>
              </dd>
            </div>
            <div v-if="tanggalKedaluwarsa" class="flex flex-col">
              <dt class="text-[#4B5563]">Berlaku Sampai</dt>
              <dd class="font-semibold text-[#1C2B22]">
                {{ tanggalKedaluwarsa }}
              </dd>
            </div>
          </dl>

          <p class="text-xs text-[#4B5563] leading-relaxed">
            Siapa pun yang memiliki tautan atau kode QR ini dapat membuka dan
            mengunduh foto ini sampai masa berlakunya berakhir.
          </p>
        </div>
      </section>
    </main>
  </div>
</template>

<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import BrandLogo from '@/components/common/Layout/Landing-Page-Public/BrandLogo.vue'
import {
  fetchSharedPhoto,
  getSharedPhotoFileUrl,
} from '@/utils/galleriesApi.js'

const route = useRoute()

const status = ref('loading')
const metadata = ref(null)
const errorMessage = ref('')
const gambarGagal = ref(false)
const gambarMemuat = ref(true)
const imageKey = ref(0)
const previewImgRef = ref(null)

let loadId = 0
let originalPollTimer = null
let originalPollCount = 0
const MAX_ORIGINAL_POLLS = 24
const ORIGINAL_POLL_INTERVAL_MS = 2500

const hentikanPollOriginal = () => {
  if (originalPollTimer) {
    clearTimeout(originalPollTimer)
    originalPollTimer = null
  }
  originalPollCount = 0
}

function formatUkuranFile(bytes) {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes <= 0) {
    return ''
  }
  if (bytes < 1024 * 1024) {
    const kb = Math.max(1, Math.round(bytes / 1024))
    return `${kb} KB`
  }
  const mb = bytes / (1024 * 1024)
  return `${new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(mb)} MB`
}

const tokenAktif = computed(() => String(route.params.token || '').trim())

const previewUrl = computed(() => {
  if (!tokenAktif.value) return ''
  return getSharedPhotoFileUrl(tokenAktif.value, {
    variant: metadata.value?.hasCompressed ? 'compressed' : 'original',
  })
})

const downloadCompressedUrl = computed(() =>
  tokenAktif.value
    ? getSharedPhotoFileUrl(tokenAktif.value, {
        variant: 'compressed',
        download: true,
      })
    : '',
)

const downloadOriginalUrl = computed(() =>
  tokenAktif.value
    ? getSharedPhotoFileUrl(tokenAktif.value, {
        variant: 'original',
        download: true,
      })
    : '',
)

const previewWidth = computed(
  () => metadata.value?.compressedWidth || metadata.value?.width || null,
)

const previewHeight = computed(
  () => metadata.value?.compressedHeight || metadata.value?.height || null,
)

const judulFoto = computed(
  () => metadata.value?.templateName || 'Hasil Foto Photobooth',
)

const altFoto = computed(() =>
  metadata.value?.templateName
    ? `Hasil foto photobooth ${metadata.value.templateName}`
    : 'Hasil foto photobooth',
)

const hasOriginalFile = computed(
  () => metadata.value?.hasOriginal !== false,
)

const tampilDuaTombol = computed(
  () =>
    Boolean(metadata.value?.hasCompressed) &&
    (hasOriginalFile.value || Boolean(metadata.value?.originalPending)),
)

const ukuranKompres = computed(() =>
  formatUkuranFile(metadata.value?.compressedBytes),
)

const ukuranAsli = computed(() =>
  formatUkuranFile(metadata.value?.originalBytes),
)

const labelKompres = computed(() =>
  ukuranKompres.value ? `JPG · ${ukuranKompres.value}` : 'Format JPG',
)

const labelAsli = computed(() =>
  ukuranAsli.value ? `PNG · ${ukuranAsli.value}` : 'Format PNG',
)

const tanggalKedaluwarsa = computed(() => {
  if (!metadata.value?.expiresAt) return ''
  const date = new Date(metadata.value.expiresAt)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date)
})

const onGambarLoad = () => {
  gambarGagal.value = false
  gambarMemuat.value = false
}

const onGambarError = () => {
  gambarGagal.value = true
  gambarMemuat.value = false
}

const jadwalkanPollOriginal = (token, myLoadId) => {
  if (originalPollCount >= MAX_ORIGINAL_POLLS) return
  originalPollTimer = setTimeout(async () => {
    originalPollTimer = null
    if (myLoadId !== loadId) return
    originalPollCount++
    try {
      const latest = await fetchSharedPhoto(token)
      if (myLoadId !== loadId) return
      metadata.value = latest
      if (!latest.hasOriginal && latest.originalPending) {
        jadwalkanPollOriginal(token, myLoadId)
      }
    } catch {
      if (myLoadId === loadId && metadata.value?.originalPending) {
        jadwalkanPollOriginal(token, myLoadId)
      }
    }
  }, ORIGINAL_POLL_INTERVAL_MS)
}

const muatHasil = async () => {
  const myLoadId = ++loadId
  const token = tokenAktif.value
  hentikanPollOriginal()

  status.value = 'loading'
  metadata.value = null
  errorMessage.value = ''
  gambarGagal.value = false
  gambarMemuat.value = true

  if (!token) {
    status.value = 'not_found'
    return
  }

  try {
    const data = await fetchSharedPhoto(token)
    if (myLoadId !== loadId) return
    metadata.value = data
    imageKey.value++
    status.value = 'ready'
    if (!data.hasOriginal && data.originalPending) {
      jadwalkanPollOriginal(token, myLoadId)
    }
    await nextTick()
    if (
      myLoadId === loadId &&
      previewImgRef.value?.complete &&
      previewImgRef.value?.naturalWidth > 0
    ) {
      gambarMemuat.value = false
    }
  } catch (err) {
    if (myLoadId !== loadId) return
    if (err?.status === 404) {
      status.value = 'not_found'
    } else if (err?.status === 410) {
      status.value = 'expired'
    } else {
      errorMessage.value =
        err?.message ||
        'Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.'
      status.value = 'error'
    }
  }
}

onMounted(() => {
  muatHasil()
})

onUnmounted(() => {
  loadId++
  hentikanPollOriginal()
})

watch(tokenAktif, () => {
  muatHasil()
})
</script>
