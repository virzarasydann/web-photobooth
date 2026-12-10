<template>
  <div class="min-h-screen bg-[#F5F6F8] text-[#1C2B22] font-sans flex flex-col">
    <header
      class="h-[56px] shrink-0 bg-white border-b border-[#DCE7E8] px-4 md:px-6 flex items-center justify-between"
    >
      <RouterLink to="/" class="no-underline shrink-0 flex items-center">
        <BrandLogo size="sm" />
      </RouterLink>

      <RouterLink
        to="/photobooth/guest"
        class="inline-flex items-center px-3 py-1.5 rounded-xl text-xs font-semibold text-[#2F523E] bg-[#F4F8F8] border border-[#DCE7E8] hover:bg-[#2F523E] hover:text-white transition-colors no-underline"
      >
        Buka Photobooth
      </RouterLink>
    </header>

    <main
      class="flex-1 w-full max-w-2xl mx-auto px-4 py-6 sm:py-8 flex flex-col items-center justify-center"
    >
      <section
        v-if="status === 'loading'"
        role="status"
        class="w-full max-w-md bg-white border border-[#DCE7E8] rounded-2xl p-8 flex flex-col items-center text-center gap-3"
      >
        <span
          class="w-8 h-8 rounded-full border-2 border-[#DCE7E8] border-t-[#2F523E] animate-spin motion-reduce:animate-none"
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
        <p class="text-sm text-gray-600 leading-relaxed">
          Periksa kembali kode QR atau tautan yang Anda buka.
        </p>
        <RouterLink
          to="/"
          class="mt-2 inline-flex items-center justify-center px-4 py-2.5 rounded-xl text-xs font-semibold text-[#2F523E] bg-white border border-[#DCE7E8] hover:bg-[#2F523E] hover:text-white transition-colors no-underline"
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
        <p class="text-sm text-gray-600 leading-relaxed">
          Tautan hasil photobooth berlaku selama 30 hari sejak foto dibuat.
        </p>
        <RouterLink
          to="/"
          class="mt-2 inline-flex items-center justify-center px-4 py-2.5 rounded-xl text-xs font-semibold text-[#2F523E] bg-white border border-[#DCE7E8] hover:bg-[#2F523E] hover:text-white transition-colors no-underline"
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
        <p class="text-sm text-gray-600 leading-relaxed">
          {{ errorMessage }}
        </p>
        <button
          type="button"
          @click="muatHasil"
          class="mt-2 inline-flex items-center justify-center px-4 py-2.5 rounded-xl text-xs font-semibold text-white bg-[#2F523E] hover:bg-[#244030] transition-colors cursor-pointer"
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
          class="w-full bg-white border border-[#DCE7E8] rounded-2xl p-3 sm:p-4 flex items-center justify-center"
        >
          <div
            v-if="gambarGagal"
            role="alert"
            class="py-10 px-4 flex flex-col items-center text-center gap-3"
          >
            <p class="text-sm font-semibold text-red-700">
              File gambar gagal dimuat. Periksa koneksi lalu coba lagi.
            </p>
            <button
              type="button"
              @click="muatHasil"
              class="inline-flex items-center justify-center px-4 py-2 rounded-xl text-xs font-semibold text-white bg-[#2F523E] hover:bg-[#244030] transition-colors cursor-pointer"
            >
              Coba Lagi
            </button>
          </div>
          <img
            v-else
            :key="imageKey"
            :src="fileUrl"
            :alt="altFoto"
            :width="metadata.width || undefined"
            :height="metadata.height || undefined"
            class="max-h-[72vh] w-auto max-w-full object-contain block"
            @error="gambarGagal = true"
            @load="gambarGagal = false"
          />
        </div>

        <div
          v-if="!gambarGagal"
          class="w-full bg-white border border-[#DCE7E8] rounded-2xl p-4 flex flex-col gap-3"
        >
          <a
            :href="downloadUrl"
            download="photobooth-hasil.png"
            data-testid="hasil-download-btn"
            class="w-full py-3 px-4 rounded-xl text-sm font-semibold text-white bg-[#CD692C] hover:bg-[#B85820] transition-colors flex items-center justify-center gap-2 no-underline"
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
            <span>Unduh Foto Asli (.PNG)</span>
          </a>

          <dl
            class="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 border-t border-[#DCE7E8] text-xs"
          >
            <div v-if="metadata.templateName" class="flex flex-col">
              <dt class="text-gray-500">Template</dt>
              <dd class="font-semibold text-[#1C2B22]">
                {{ metadata.templateName }}
              </dd>
            </div>
            <div
              v-if="metadata.width && metadata.height"
              class="flex flex-col"
            >
              <dt class="text-gray-500">Resolusi Asli</dt>
              <dd class="font-semibold text-[#1C2B22]">
                {{ metadata.width }} × {{ metadata.height }} px
              </dd>
            </div>
            <div v-if="tanggalKedaluwarsa" class="flex flex-col">
              <dt class="text-gray-500">Berlaku Sampai</dt>
              <dd class="font-semibold text-[#1C2B22]">
                {{ tanggalKedaluwarsa }}
              </dd>
            </div>
          </dl>

          <p class="text-[11px] text-gray-500 leading-relaxed">
            Siapa pun yang memiliki tautan atau kode QR ini dapat membuka dan
            mengunduh foto ini sampai masa berlakunya berakhir.
          </p>
        </div>
      </section>
    </main>
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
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
const imageKey = ref(0)

let loadId = 0

const tokenAktif = computed(() => String(route.params.token || '').trim())

const fileUrl = computed(() =>
  tokenAktif.value ? getSharedPhotoFileUrl(tokenAktif.value) : '',
)

const downloadUrl = computed(() =>
  tokenAktif.value
    ? getSharedPhotoFileUrl(tokenAktif.value, { download: true })
    : '',
)

const altFoto = computed(() =>
  metadata.value?.templateName
    ? `Hasil foto photobooth ${metadata.value.templateName}`
    : 'Hasil foto photobooth',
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

const muatHasil = async () => {
  const myLoadId = ++loadId
  const token = tokenAktif.value

  status.value = 'loading'
  metadata.value = null
  errorMessage.value = ''
  gambarGagal.value = false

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

watch(tokenAktif, () => {
  muatHasil()
})
</script>
