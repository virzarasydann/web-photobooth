<template>
  <section
    class="template-section min-h-0 lg:h-full flex flex-col justify-between py-1"
  >
    <div
      class="template-header flex items-center justify-between flex-wrap gap-2 pb-2 border-b border-[#DCE7E8] shrink-0"
    >
      <div>
        <h2
          class="template-title font-bold text-base md:text-lg text-[#1C2B22]"
        >
          Desain Strip Foto
        </h2>
        <p class="template-subtitle text-[11px] md:text-xs text-gray-500">
          {{ template?.name || 'Template Desain' }} •
          {{ template?.slot || 4 }} Slot Foto
        </p>
      </div>

      <button
        type="button"
        @click="modalTemplate = true"
        class="template-btn-change inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-[#2F523E] bg-white border border-[#DCE7E8] hover:bg-[#2F523E] hover:text-white transition-all cursor-pointer shadow-2xs active:scale-95"
      >
        <svg
          class="w-3.5 h-3.5"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          stroke-width="2"
        >
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            d="M6 13.5V3.75m0 9.75a1.5 1.5 0 0 1 0 3m0-3a1.5 1.5 0 0 0 0 3m0 3.75V16.5m12-3V3.75m0 9.75a1.5 1.5 0 0 1 0 3m0-3a1.5 1.5 0 0 0 0 3m0 3.75V16.5m-6-9V3.75m0 3.75a1.5 1.5 0 0 1 0 3m0-3a1.5 1.5 0 0 0 0 3m0 9.75V10.5"
          />
        </svg>
        <span>Ganti Template</span>
      </button>
    </div>

    <div
      ref="canvasWrapperRef"
      class="template-canvas-wrapper flex-1 min-h-[260px] lg:min-h-0 w-full flex justify-center items-center py-2 overflow-hidden my-1"
    >
      <div
        v-if="sedangMemuatTemplate"
        class="text-center text-xs text-gray-500 px-4"
      >
        Memuat daftar template...
      </div>
      <div
        v-else-if="errorTemplate"
        class="flex flex-col items-center gap-2 text-center px-4"
      >
        <p class="text-xs text-red-600 font-semibold">
          {{ errorTemplate }}
        </p>
        <button
          type="button"
          @click="emit('muatUlangTemplate')"
          class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-[#2F523E] bg-white border border-[#DCE7E8] hover:bg-[#2F523E] hover:text-white transition-all cursor-pointer shadow-2xs"
        >
          Coba Lagi
        </button>
      </div>
      <div
        v-else-if="!template"
        class="text-center text-xs text-gray-500 px-4"
      >
        Belum ada template yang tersedia.
      </div>
      <div
        v-show="!sedangMemuatTemplate && !errorTemplate && template"
        ref="containerRef"
        class="drop-shadow-2xl flex items-center justify-center transition-transform"
      ></div>
    </div>

    <div
      class="template-action-footer flex flex-col gap-1.5 pt-2 border-t border-[#DCE7E8] shrink-0"
    >
      <div
        v-if="sesiSelesai && !sudahLanjutkan"
        class="template-continue-row flex flex-col gap-1.5"
      >
        <button
          type="button"
          data-testid="btn-lanjutkan"
          @click="lanjutkanKeHasil"
          class="w-full min-h-[42px] py-2.5 px-4 rounded-xl text-xs sm:text-sm font-semibold text-white bg-[#2F523E] hover:bg-[#244030] transition-colors cursor-pointer shadow-xs flex items-center justify-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F523E]"
        >
          <span>Lanjutkan</span>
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
              d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3"
            />
          </svg>
        </button>
      </div>

      <div
        v-else-if="sesiSelesai && sudahLanjutkan"
        class="template-action-btn-row flex flex-col gap-2"
      >
        <div
          class="template-action-buttons flex flex-row items-center gap-2 w-full"
        >
          <button
            type="button"
            @click="unduhFoto"
            class="template-btn-action flex-1 min-w-0 min-h-[42px] py-2 px-3 rounded-xl text-xs font-semibold text-white bg-[#CD692C] hover:bg-[#B85820] transition-all cursor-pointer shadow-xs flex items-center justify-center gap-1.5 active:scale-98 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CD692C]"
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
            <span class="btn-text-full">Unduh (.PNG)</span>
            <span class="btn-text-short hidden">Unduh</span>
          </button>

          <button
            type="button"
            @click="cetakFoto"
            class="template-btn-action flex-1 min-w-0 min-h-[42px] py-2 px-3 rounded-xl text-xs font-semibold text-[#2F523E] bg-white border border-[#DCE7E8] hover:bg-gray-50 transition-all cursor-pointer shadow-2xs flex items-center justify-center gap-1.5 active:scale-98 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F523E]"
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
                d="M6.72 13.829c-.24.03-.48.062-.72.096m.72-.096a42.415 42.415 0 0 1 10.56 0m-10.56 0L6.34 18m10.94-4.171c.24.03.48.062.72.096m-.72-.096L17.66 18m0 0 .229 2.523a1.125 1.125 0 0 1-1.12 1.227H7.231c-.662 0-1.18-.568-1.12-1.227L6.34 18m11.318 0h1.091A2.25 2.25 0 0 0 21 15.75V9.456c0-1.081-.768-2.015-1.837-2.175a48.055 48.055 0 0 0-1.913-.247M6.34 18H5.25A2.25 2.25 0 0 1 3 15.75V9.456c0-1.081.768-2.015 1.837-2.175a48.041 48.041 0 0 1 1.913-.247m10.5 0a48.536 48.536 0 0 0-10.5 0m10.5 0V3.375c0-.621-.504-1.125-1.125-1.125h-8.25c-.621 0-1.125.504-1.125 1.125v3.659M18 10.5h.008v.008H18V10.5Zm-3 0h.008v.008H15V10.5Z"
              />
            </svg>
            <span>Cetak</span>
          </button>
        </div>

        <div
          data-testid="qr-share-box"
          class="template-qr-box w-full rounded-xl border border-[#DCE7E8] bg-white p-2.5 flex flex-row items-center gap-3 shadow-2xs"
        >
          <template v-if="qrStatus === 'loading'">
            <div
              class="w-[104px] h-[104px] shrink-0 rounded-lg border border-[#DCE7E8] bg-[#F5F6F8] flex flex-col items-center justify-center gap-1.5 text-[#486153]"
              role="status"
            >
              <span
                class="w-5 h-5 rounded-full border-2 border-[#DCE7E8] border-t-[#2F523E] animate-spin motion-reduce:animate-none"
              ></span>
              <span class="text-[10px] font-semibold">Menyiapkan...</span>
            </div>
            <div class="min-w-0 flex-1 text-left">
              <p class="text-xs font-semibold text-[#1C2B22] leading-tight">
                Menyiapkan kode QR
              </p>
              <p class="text-[11px] text-[#4B5563] mt-0.5 leading-snug">
                Mengunggah pratinjau cepat untuk tautan foto.
              </p>
            </div>
          </template>

          <template v-else-if="qrStatus === 'ready' && qrDataUrl">
            <div
              class="w-[104px] h-[104px] shrink-0 rounded-lg bg-white border border-[#DCE7E8] p-1 flex items-center justify-center"
            >
              <img
                :src="qrDataUrl"
                alt="Kode QR untuk membuka hasil foto"
                width="96"
                height="96"
                class="w-full h-full object-contain block"
              />
            </div>
            <div
              class="min-w-0 flex-1 flex flex-col items-start text-left gap-1.5"
            >
              <p class="text-xs font-bold text-[#1C2B22] leading-tight">
                Pindai untuk membuka foto
              </p>
              <div class="flex flex-wrap items-center gap-1.5">
                <a
                  :href="qrShareUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="inline-flex items-center justify-center min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-semibold text-[#2F523E] bg-[#F4F8F8] border border-[#DCE7E8] hover:bg-[#2F523E] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C2B22] transition-colors no-underline cursor-pointer"
                >
                  Buka
                </a>
                <button
                  type="button"
                  @click="salinTautanQr"
                  class="inline-flex items-center justify-center min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-semibold text-[#2F523E] bg-white border border-[#DCE7E8] hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C2B22] transition-colors cursor-pointer"
                >
                  {{ qrCopied ? 'Tersalin' : 'Salin Tautan' }}
                </button>
              </div>
              <p
                v-if="originalUploadStatus === 'uploading'"
                role="status"
                data-testid="qr-original-uploading"
                class="text-[10px] text-[#4B5563] leading-snug"
              >
                Mengunggah foto asli (.PNG) di latar belakang...
              </p>
            </div>
          </template>

          <template v-else-if="qrStatus === 'error'">
            <div
              role="alert"
              class="min-w-0 flex-1 flex flex-col items-start text-left gap-1.5"
            >
              <p class="text-[11px] font-semibold text-red-700 leading-snug">
                {{ qrError }}
              </p>
              <p class="text-[10px] text-[#4B5563] leading-snug">
                Unduh dan Cetak tetap bisa dipakai.
              </p>
              <button
                type="button"
                @click="cobaLagiQr"
                class="inline-flex items-center justify-center min-h-[34px] px-3 py-1 rounded-xl text-[11px] font-semibold text-white bg-[#2F523E] hover:bg-[#244030] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C2B22] transition-colors cursor-pointer"
              >
                Coba Lagi
              </button>
            </div>
          </template>
        </div>
      </div>

      <p
        v-if="sesiSelesai && sudahLanjutkan && qrStatus === 'ready'"
        class="text-[10px] text-gray-600 text-center leading-snug"
      >
        Siapa pun dengan tautan ini dapat membuka foto selama 30 hari.
      </p>
      <p
        v-if="sesiSelesai && sudahLanjutkan && qrStatus === 'ready' && qrIsLocalhost"
        role="status"
        class="text-[10px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2 py-1 text-center leading-snug"
      >
        QR ini mengarah ke localhost dan hanya bisa dibuka dari perangkat ini.
      </p>

      <p
        class="template-helper-text text-[10px] md:text-[11px] text-gray-500 text-center"
      >
        {{ teksBantuanFooter }}
      </p>
    </div>

    <ListTemplateModal
      v-model:is-open="modalTemplate"
      :daftarTemplate="daftarTemplate"
      :templateAktif="template"
      @pilihTemplate="gantiTemplate"
    />
  </section>
</template>

<script setup>
import { computed, ref, watch, onMounted, onUnmounted } from 'vue'
import ListTemplateModal from './ListTemplateModal.vue'
import Konva from 'konva'
import QRCode from 'qrcode'
import {
  buildPublicShareUrl,
  isLocalhostShareUrl,
  uploadShareOriginal,
  uploadSharePhoto,
} from '@/utils/galleriesApi.js'

const props = defineProps({
  daftarFoto: {
    type: Array,
    default: () => [],
  },
  daftarTemplate: {
    type: Array,
    default: () => [],
  },
  templateAktif: {
    type: Object,
    default: null,
  },
  sedangMemuatTemplate: {
    type: Boolean,
    default: false,
  },
  errorTemplate: {
    type: String,
    default: '',
  },
  retakeIndex: {
    type: Number,
    default: null,
  },
})

const emit = defineEmits([
  'pilihTemplate',
  'muatUlangTemplate',
  'reset',
  'pilihSlot',
  'slotsResolved',
  'statusLanjutkan',
])

const modalTemplate = ref(false)
const containerRef = ref(null)
const canvasWrapperRef = ref(null)
const template = ref(props.templateAktif || null)

const sudahLanjutkan = ref(false)
const qrStatus = ref('idle')
const qrDataUrl = ref('')
const qrShareUrl = ref('')
const qrError = ref('')
const qrCopied = ref(false)
const originalUploadStatus = ref('idle')

const MAX_COMPRESSED_JPEG_BYTES = 5 * 1024 * 1024
const UUID_V4_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

const jumlahSlotAktif = computed(() => {
  const tmpl = template.value
  if (!tmpl) return 0
  if (Array.isArray(tmpl.slotsConfig) && tmpl.slotsConfig.length > 0) {
    return tmpl.slotsConfig.length
  }
  return Number(tmpl.slot) || 0
})

const sesiSelesai = computed(() => {
  const total = jumlahSlotAktif.value
  if (total <= 0 || props.daftarFoto.length < total) return false
  for (let i = 0; i < total; i++) {
    if (!props.daftarFoto[i]) return false
  }
  return true
})

const teksBantuanFooter = computed(() => {
  if (props.daftarFoto.length === 0) {
    return 'Tekan Ambil Foto (atau Spasi) pada kamera untuk mengisi slot'
  }
  if (!sesiSelesai.value) {
    return `Terisi ${props.daftarFoto.length} dari ${jumlahSlotAktif.value} slot. Lengkapi semua slot untuk melanjutkan.`
  }
  if (!sudahLanjutkan.value) {
    return 'Periksa hasil foto atau foto ulang slot sebelum klik Lanjutkan'
  }
  return 'Format Strip Foto HD siap disimpan, dicetak, atau dipindai'
})

const qrIsLocalhost = computed(() => isLocalhostShareUrl(qrShareUrl.value))

let stage = null
let layer = null
let resizeObserver = null
let renderId = 0 // penanda render terbaru
let skalaSekarang = 1 // skala tampilan, dipakai saat unduh/cetak
let nativeTemplateWidth = 0
let nativeTemplateHeight = 0
let uploadGeneration = 0
let sidikTerunggah = null
let sidikSedangProses = null
let sidikTerakhir = null
let activeSlots = []
let activeRenderPromise = null
let renderTerakhirError = ''
let copyResetTimer = null

const buatSidikHasil = () => {
  const total = jumlahSlotAktif.value
  return {
    templateId: String(template.value?.id || ''),
    bgUrl: String(template.value?.backgroundUrl || ''),
    photos: props.daftarFoto.slice(0, total),
  }
}

const sidikSama = (a, b) => {
  if (!a || !b) return false
  if (a.templateId !== b.templateId || a.bgUrl !== b.bgUrl) return false
  if (a.photos.length !== b.photos.length) return false
  for (let i = 0; i < a.photos.length; i++) {
    if (a.photos[i] !== b.photos[i]) return false
  }
  return true
}

const resetQrState = (nextStatus = 'idle') => {
  uploadGeneration++
  sidikTerunggah = null
  sidikSedangProses = null
  qrStatus.value = nextStatus
  qrDataUrl.value = ''
  qrShareUrl.value = ''
  qrError.value = ''
  qrCopied.value = false
  originalUploadStatus.value = 'idle'
  if (copyResetTimer) {
    clearTimeout(copyResetTimer)
    copyResetTimer = null
  }
}

const loadImage = (src) => {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'Anonymous'
    img.onload = () => resolve(img)
    img.onerror = (err) => reject(err)
    img.src = src
  })
}

const hitungCrop = (image, targetWidth, targetHeight) => {
  const imgWidth = image.naturalWidth || image.width
  const imgHeight = image.naturalHeight || image.height
  const imageAspect = imgWidth / imgHeight
  const targetAspect = targetWidth / targetHeight

  let cropWidth = imgWidth
  let cropHeight = imgHeight
  let cropX = 0
  let cropY = 0

  if (imageAspect > targetAspect) {
    cropWidth = imgHeight * targetAspect
    cropX = (imgWidth - cropWidth) / 2
  } else {
    cropHeight = imgWidth / targetAspect
    cropY = (imgHeight - cropHeight) / 2
  }

  return {
    x: cropX,
    y: cropY,
    width: cropWidth,
    height: cropHeight,
  }
}

// Template lama (atau template yang belum punya slotsConfig)
// tidak punya posisi slot. Untuk itu slot disusun otomatis:
//  - gambar cukup lebar  -> 2 kolom (contoh 2x2 atau 2x3)
//  - gambar sempit       -> 1 kolom ke bawah (strip klasik)
const buatSlotOtomatis = (jumlah, lebar, tinggi) => {
  const kolom =
    lebar / tinggi >= 0.65 && jumlah >= 4 ? 2 : 1
  const baris = Math.ceil(jumlah / kolom)
  const jarak = lebar * 0.04
  const tepi = lebar * 0.08
  const lebarSlot =
    (lebar - tepi * 2 - jarak * (kolom - 1)) / kolom
  const tinggiSlot =
    (tinggi - tepi * 2 - jarak * (baris - 1)) / baris

  const hasil = []
  for (let i = 0; i < jumlah; i++) {
    hasil.push({
      slotIndex: i + 1,
      shape: 'rect',
      x: Math.round(
        tepi + (i % kolom) * (lebarSlot + jarak),
      ),
      y: Math.round(
        tepi + Math.floor(i / kolom) * (tinggiSlot + jarak),
      ),
      width: Math.round(lebarSlot),
      height: Math.round(tinggiSlot),
    })
  }
  return hasil
}

// Ambil daftar slot: pakai slotsConfig kalau ada, kalau tidak buat otomatis
const ambilDaftarSlot = (tmpl, lebar, tinggi) => {
  if (
    Array.isArray(tmpl.slotsConfig) &&
    tmpl.slotsConfig.length > 0
  ) {
    return tmpl.slotsConfig
  }
  return buatSlotOtomatis(tmpl.slot || 4, lebar, tinggi)
}

const renderCanvas = async () => {
  if (!containerRef.value || !template.value) return

  const currentTemplate = template.value
  const myRenderId = ++renderId

  let bgImgObj
  try {
    bgImgObj = await loadImage(
      currentTemplate.backgroundUrl,
    )
  } catch (e) {
    console.error('Gagal memuat background template:', e)
    if (myRenderId === renderId) {
      renderTerakhirError = 'Gagal memuat gambar template untuk membuat QR.'
    }
    return
  }
  // Kalau sudah ada render yang lebih baru, hentikan yang ini
  if (myRenderId !== renderId) return

  const nativeWidth = bgImgObj.naturalWidth || bgImgObj.width || 320
  const nativeHeight = bgImgObj.naturalHeight || bgImgObj.height || 960
  nativeTemplateWidth = nativeWidth
  nativeTemplateHeight = nativeHeight

  const wrapper =
    canvasWrapperRef.value ||
    containerRef.value?.parentElement
  const availWidth = Math.max(
    60,
    (wrapper?.clientWidth || 260) - 16,
  )
  const availHeight = Math.max(
    80,
    (wrapper?.clientHeight || 360) - 16,
  )

  const widthScale = availWidth / nativeWidth
  const heightScale = availHeight / nativeHeight
  const scale = Math.min(widthScale, heightScale, 2.0)
  skalaSekarang = scale

  if (!stage) {
    stage = new Konva.Stage({
      container: containerRef.value,
      width: nativeWidth * scale,
      height: nativeHeight * scale,
    })
    layer = new Konva.Layer()
    stage.add(layer)

    const resolveSlotAtPointer = () => {
      if (!stage || !skalaSekarang || !activeSlots.length) return -1
      const pos = stage.getPointerPosition()
      if (!pos) return -1
      const lx = pos.x / skalaSekarang
      const ly = pos.y / skalaSekarang
      for (let i = 0; i < activeSlots.length; i++) {
        const s = activeSlots[i]
        if (
          props.daftarFoto[i] &&
          lx >= s.x &&
          lx <= s.x + s.width &&
          ly >= s.y &&
          ly <= s.y + s.height
        ) {
          return i
        }
      }
      return -1
    }

    stage.on('click tap', () => {
      const idx = resolveSlotAtPointer()
      if (idx >= 0) {
        emit('pilihSlot', idx)
      }
    })

    stage.on('mousemove', () => {
      if (!stage) return
      const idx = resolveSlotAtPointer()
      stage.container().style.cursor = idx >= 0 ? 'pointer' : 'default'
    })
  } else {
    stage.width(nativeWidth * scale)
    stage.height(nativeHeight * scale)
    layer.destroyChildren()
  }

  stage.scale({ x: scale, y: scale })

  const isOverlay = currentTemplate.isOverlay === true

  const konvaBg = new Konva.Image({
    image: bgImgObj,
    x: 0,
    y: 0,
    width: nativeWidth,
    height: nativeHeight,
  })

  // Jika bukan overlay (background solid), gambar template di dasar/bawah
  if (!isOverlay) {
    layer.add(konvaBg)
  }

  const daftarSlot = ambilDaftarSlot(
    currentTemplate,
    nativeWidth,
    nativeHeight,
  )
  activeSlots = daftarSlot
  emit('slotsResolved', {
    templateId: currentTemplate.id,
    slots: daftarSlot,
  })

  let adaFotoGagal = false

  for (let i = 0; i < daftarSlot.length; i++) {
    const slot = daftarSlot[i]
    const nomor = slot.slotIndex || i + 1
    const bulat = slot.shape === 'circle'
    const photoUrl = props.daftarFoto[i]
    const tengahX = slot.x + slot.width / 2
    const tengahY = slot.y + slot.height / 2
    const radius = Math.min(slot.width, slot.height) / 2

    // Skala tipografi dan garis proporsional terhadap ukuran slot (cocok untuk HD dan LD)
    const fontSize = Math.max(12, Math.round(slot.height * 0.08))
    const strokeWidth = Math.max(1.5, Math.round(slot.width * 0.008))
    const dashLen = Math.max(4, Math.round(slot.width * 0.02))

    if (photoUrl) {
      try {
        const photoImgObj = await loadImage(photoUrl)
        if (myRenderId !== renderId) return

        // Untuk template overlay transparan, beri sedikit bleed (2-4px) ke bawah bingkai agar tidak ada celah garis putih
        const bleed = isOverlay ? Math.max(2, Math.round(slot.width * 0.01)) : 0
        const photoX = slot.x - bleed
        const photoY = slot.y - bleed
        const photoW = slot.width + bleed * 2
        const photoH = slot.height + bleed * 2

        const konvaPhoto = new Konva.Image({
          image: photoImgObj,
          x: photoX,
          y: photoY,
          width: photoW,
          height: photoH,
          crop: hitungCrop(
            photoImgObj,
            photoW,
            photoH,
          ),
        })

        if (bulat) {
          // Slot bulat: foto dipotong membentuk lingkaran
          const grup = new Konva.Group({
            clipFunc: (ctx) => {
              ctx.arc(
                tengahX,
                tengahY,
                radius + (isOverlay ? bleed : 0),
                0,
                Math.PI * 2,
                false,
              )
            },
          })
          grup.add(konvaPhoto)
          layer.add(grup)
        } else {
          layer.add(konvaPhoto)
        }
      } catch (err) {
        adaFotoGagal = true
        console.error(
          `Gagal render foto ke slot ${nomor}:`,
          err,
        )
      }
    } else {
      // Slot kosong: kotak atau lingkaran putus-putus
      const penanda = bulat
        ? new Konva.Circle({
            x: tengahX,
            y: tengahY,
            radius: radius,
            fill: '#F4F7F7',
            stroke: '#D3E0E1',
            strokeWidth: strokeWidth,
            dash: [dashLen, dashLen],
          })
        : new Konva.Rect({
            x: slot.x,
            y: slot.y,
            width: slot.width,
            height: slot.height,
            fill: '#F4F7F7',
            stroke: '#D3E0E1',
            strokeWidth: strokeWidth,
            dash: [dashLen, dashLen],
          })
      layer.add(penanda)

      const slotText = new Konva.Text({
        x: slot.x,
        y: Math.round(tengahY - fontSize / 2),
        width: slot.width,
        text: `Slot ${nomor}`,
        fontSize: fontSize,
        fontFamily: 'sans-serif',
        fontStyle: 'bold',
        fill: '#94A3B8',
        align: 'center',
      })
      layer.add(slotText)
    }
  }

  // Jika overlay (PNG dengan lubang transparan), gambar bingkai DI ATAS foto
  // sehingga stiker, ornamen, dan lengkungan bingkai template menutupi pinggir foto dengan rapi
  if (isOverlay) {
    layer.add(konvaBg)
  }

  layer.batchDraw()

  if (myRenderId !== renderId) return
  renderTerakhirError = adaFotoGagal
    ? 'Sebagian foto gagal dimuat ke template.'
    : ''
}

const jalankanRenderCanvas = () => {
  const promise = renderCanvas().finally(() => {
    if (activeRenderPromise === promise) {
      activeRenderPromise = null
    }
  })
  activeRenderPromise = promise
  return promise
}

const lanjutkanKeHasil = async () => {
  if (!sesiSelesai.value) return
  sudahLanjutkan.value = true

  const sidikSekarang = buatSidikHasil()
  if (
    sidikSama(sidikSekarang, sidikTerunggah) ||
    sidikSama(sidikSekarang, sidikSedangProses)
  ) {
    return
  }

  qrStatus.value = 'loading'
  qrError.value = ''

  while (activeRenderPromise) {
    await activeRenderPromise
  }
  if (!sesiSelesai.value || !sudahLanjutkan.value) return

  if (renderTerakhirError) {
    qrStatus.value = 'error'
    qrError.value = renderTerakhirError
    return
  }

  const sidikTerbaru = buatSidikHasil()
  if (
    !sidikSama(sidikTerbaru, sidikTerunggah) &&
    !sidikSama(sidikTerbaru, sidikSedangProses)
  ) {
    await unggahDanBuatQr(sidikTerbaru)
  }
}

const unggahOriginalDiLatarBelakang = async (
  exportCanvas,
  token,
  uploadSecret,
  myGen,
) => {
  originalUploadStatus.value = 'uploading'
  try {
    const pngHasil = await canvasKePngAsli(exportCanvas)
    if (myGen !== uploadGeneration) return
    if (!pngHasil) {
      originalUploadStatus.value = 'error'
      return
    }
    const origFormData = new FormData()
    origFormData.append('file', pngHasil.blob, 'photobooth-strip.png')
    await uploadShareOriginal(token, uploadSecret, origFormData)
    if (myGen !== uploadGeneration) return
    originalUploadStatus.value = 'done'
  } catch {
    if (myGen !== uploadGeneration) return
    originalUploadStatus.value = 'error'
  } finally {
    exportCanvas.width = 0
    exportCanvas.height = 0
  }
}

const unggahDanBuatQr = async (sidikTarget) => {
  const myGen = ++uploadGeneration
  sidikSedangProses = sidikTarget
  qrStatus.value = 'loading'
  qrError.value = ''
  qrDataUrl.value = ''
  qrShareUrl.value = ''
  qrCopied.value = false
  originalUploadStatus.value = 'idle'

  let exportCanvas = null
  let backgroundTaken = false

  try {
    exportCanvas = eksporStripCanvas()
    if (!exportCanvas) {
      sidikSedangProses = null
      qrStatus.value = 'error'
      qrError.value = 'Gagal mengekspor foto pada resolusi asli template.'
      return
    }

    // Upload fast compressed JPEG first so QR appears in ~1-2s, then upload lossless PNG in background.
    const jpegBlob = await canvasKeJpegKompres(exportCanvas)
    if (myGen !== uploadGeneration) return

    const formData = new FormData()
    if (jpegBlob) {
      formData.append('file', jpegBlob, 'photobooth-strip.jpg')
    } else {
      const fallbackPng = await canvasKePngAsli(exportCanvas)
      if (myGen !== uploadGeneration) return
      if (!fallbackPng) {
        sidikSedangProses = null
        qrStatus.value = 'error'
        qrError.value = 'Gagal mengekspor foto pada resolusi asli template.'
        return
      }
      formData.append('file', fallbackPng.blob, 'photobooth-strip.png')
    }

    if (UUID_V4_PATTERN.test(sidikTarget.templateId)) {
      formData.append('idTemplates', sidikTarget.templateId)
    }

    const response = await uploadSharePhoto(formData)
    if (myGen !== uploadGeneration) return

    const urlHasil = buildPublicShareUrl(response.token)
    const dataUrl = await QRCode.toDataURL(urlHasil, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: 512,
      color: {
        dark: '#000000',
        light: '#FFFFFF',
      },
    })
    if (myGen !== uploadGeneration) return

    qrDataUrl.value = dataUrl
    qrShareUrl.value = urlHasil
    qrStatus.value = 'ready'
    sidikTerunggah = sidikTarget
    sidikSedangProses = null

    if (response.uploadSecret && !response.originalReady) {
      backgroundTaken = true
      void unggahOriginalDiLatarBelakang(
        exportCanvas,
        response.token,
        response.uploadSecret,
        myGen,
      )
    }
  } catch (err) {
    if (myGen !== uploadGeneration) return
    sidikSedangProses = null
    qrStatus.value = 'error'
    qrError.value =
      err?.message ||
      'Gagal menyiapkan kode QR. Periksa koneksi lalu coba lagi.'
  } finally {
    if (exportCanvas && !backgroundTaken) {
      exportCanvas.width = 0
      exportCanvas.height = 0
    }
  }
}

const cobaLagiQr = () => {
  if (!sesiSelesai.value || !sudahLanjutkan.value) return
  void unggahDanBuatQr(buatSidikHasil())
}

const salinTautanQr = async () => {
  if (!qrShareUrl.value) return
  let berhasil
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(qrShareUrl.value)
      berhasil = true
    } else {
      const textarea = document.createElement('textarea')
      textarea.value = qrShareUrl.value
      textarea.setAttribute('readonly', '')
      textarea.style.position = 'fixed'
      textarea.style.opacity = '0'
      document.body.appendChild(textarea)
      textarea.select()
      berhasil = document.execCommand('copy')
      document.body.removeChild(textarea)
    }
  } catch {
    berhasil = false
  }
  qrCopied.value = berhasil
  if (berhasil) {
    if (copyResetTimer) clearTimeout(copyResetTimer)
    copyResetTimer = setTimeout(() => {
      qrCopied.value = false
      copyResetTimer = null
    }, 2000)
  }
}

const gantiTemplate = (obj) => {
  template.value = obj
  emit('pilihTemplate', obj)
}

const bacaDimensiPngBlob = async (blob) => {
  if (!blob || blob.size < 24) return null
  const buf = await blob.slice(0, 24).arrayBuffer()
  const view = new DataView(buf)
  const pngSig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
  for (let i = 0; i < pngSig.length; i++) {
    if (view.getUint8(i) !== pngSig[i]) return null
  }
  if (view.getUint32(8, false) !== 13) return null
  const chunkType = String.fromCharCode(
    view.getUint8(12),
    view.getUint8(13),
    view.getUint8(14),
    view.getUint8(15),
  )
  if (chunkType !== 'IHDR') return null
  return {
    width: view.getUint32(16, false),
    height: view.getUint32(20, false),
  }
}

const eksporStripCanvas = () => {
  if (
    !stage ||
    skalaSekarang <= 0 ||
    nativeTemplateWidth <= 0 ||
    nativeTemplateHeight <= 0
  ) {
    return null
  }

  // Konva SceneCanvas floors width * pixelRatio, so exporting at 1 / skalaSekarang can drift by 1px.
  // Resetting stage scale to 1 synchronously during toCanvas renders exact native pixels without DOM reflow.
  const prevScale = { x: stage.scaleX(), y: stage.scaleY() }
  try {
    stage.scale({ x: 1, y: 1 })
    return stage.toCanvas({
      x: 0,
      y: 0,
      width: nativeTemplateWidth,
      height: nativeTemplateHeight,
      pixelRatio: 1,
    })
  } finally {
    stage.scale(prevScale)
  }
}

const canvasKeJpegKompres = async (sourceCanvas) => {
  const jpegCanvas = document.createElement('canvas')
  jpegCanvas.width = sourceCanvas.width
  jpegCanvas.height = sourceCanvas.height
  try {
    const ctx = jpegCanvas.getContext('2d')
    if (!ctx) return null
    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(0, 0, jpegCanvas.width, jpegCanvas.height)
    ctx.drawImage(sourceCanvas, 0, 0)

    let blob = null
    for (const quality of [0.86, 0.76, 0.66]) {
      blob = await new Promise((resolve) => {
        jpegCanvas.toBlob((result) => resolve(result), 'image/jpeg', quality)
      })
      if (!blob) return null
      if (blob.size <= MAX_COMPRESSED_JPEG_BYTES) {
        return blob
      }
    }
    return blob
  } finally {
    jpegCanvas.width = 0
    jpegCanvas.height = 0
  }
}

const canvasKePngAsli = async (sourceCanvas) => {
  const blob = await new Promise((resolve) => {
    sourceCanvas.toBlob((result) => resolve(result), 'image/png')
  })
  if (!blob) return null
  const dimensi = await bacaDimensiPngBlob(blob)
  if (
    !dimensi ||
    dimensi.width !== nativeTemplateWidth ||
    dimensi.height !== nativeTemplateHeight
  ) {
    return null
  }

  return {
    blob,
    width: dimensi.width,
    height: dimensi.height,
  }
}

const eksporStripPng = async () => {
  const exportCanvas = eksporStripCanvas()
  if (!exportCanvas) return null
  try {
    return await canvasKePngAsli(exportCanvas)
  } finally {
    exportCanvas.width = 0
    exportCanvas.height = 0
  }
}

const unduhFoto = async () => {
  const hasil = await eksporStripPng()
  if (!hasil) return
  const blobUrl = URL.createObjectURL(hasil.blob)
  const link = document.createElement('a')
  link.download = `photobooth-strip-${Date.now()}.png`
  link.href = blobUrl
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  setTimeout(() => URL.revokeObjectURL(blobUrl), 1000)
}

const cetakFoto = async () => {
  if (!stage) return
  const win = window.open('', '_blank')
  if (!win) return
  const hasil = await eksporStripPng()
  if (!hasil) {
    win.close()
    return
  }
  const blobUrl = URL.createObjectURL(hasil.blob)
  const revoke = () => URL.revokeObjectURL(blobUrl)
  win.document.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>Cetak Strip Foto</title>
        <style>
          @page { margin: 0; size: auto; }
          body { margin: 0; display: flex; justify-content: center; align-items: center; min-height: 100vh; background: #fff; }
          img { max-height: 96vh; width: auto; object-fit: contain; }
        </style>
      </head>
      <body>
        <img src="${blobUrl}" onload="window.print(); window.close();" />
      </body>
    </html>
  `)
  win.document.close()
  win.addEventListener('afterprint', revoke, { once: true })
  win.addEventListener('beforeunload', revoke, { once: true })
  setTimeout(revoke, 60_000)
}

watch(
  () => props.templateAktif,
  (val) => {
    template.value = val || null
  },
)

watch(
  () => [props.daftarFoto, template.value],
  () => {
    if (!sesiSelesai.value) {
      sudahLanjutkan.value = false
      sidikTerakhir = null
      resetQrState('idle')
    } else {
      const sidikSekarang = buatSidikHasil()
      if (!sidikSama(sidikSekarang, sidikTerakhir)) {
        sudahLanjutkan.value = false
        sidikTerakhir = sidikSekarang
        resetQrState('idle')
      }
    }
    jalankanRenderCanvas()
  },
  { deep: true },
)

watch(sudahLanjutkan, (val) => {
  emit('statusLanjutkan', val)
})

defineExpose({
  lanjutkanKeHasil,
  sudahLanjutkan,
})

let resizeTimer = null

onMounted(() => {
  jalankanRenderCanvas()

  const targetEl =
    canvasWrapperRef.value || containerRef.value
  if (targetEl) {
    resizeObserver = new ResizeObserver(() => {
      clearTimeout(resizeTimer)
      resizeTimer = setTimeout(() => {
        jalankanRenderCanvas()
      }, 50)
    })
    resizeObserver.observe(targetEl)
  }
})

onUnmounted(() => {
  uploadGeneration++
  if (copyResetTimer) {
    clearTimeout(copyResetTimer)
  }
  if (resizeTimer) {
    clearTimeout(resizeTimer)
  }
  if (resizeObserver) {
    resizeObserver.disconnect()
  }
  if (stage) {
    stage.destroy()
  }
})
</script>

<style scoped>
@media (orientation: landscape) and (max-height: 520px) {
  .template-section {
    display: grid !important;
    grid-template-columns: minmax(220px, 260px) 1fr !important;
    grid-template-areas:
      "canvas header"
      "canvas footer" !important;
    column-gap: 1rem !important;
    row-gap: 0.5rem !important;
    align-items: center !important;
    background: transparent !important;
    padding: 0 !important;
    border-radius: 0 !important;
    border: none !important;
    box-shadow: none !important;
    width: 100% !important;
    max-width: 100% !important;
    box-sizing: border-box !important;
    overflow-x: hidden !important;
  }
  .template-header {
    grid-area: header !important;
    border-bottom: 1px solid #DCE7E8 !important;
    padding-bottom: 0.35rem !important;
    display: flex !important;
    flex-direction: row !important;
    align-items: center !important;
    justify-content: space-between !important;
    gap: 0.5rem !important;
    width: 100% !important;
    max-width: 100% !important;
    box-sizing: border-box !important;
  }
  .template-title {
    font-size: 0.95rem !important;
    font-weight: 800 !important;
    color: #1C2B22 !important;
  }
  .template-subtitle {
    display: block !important;
    font-size: 0.72rem !important;
    color: #486153 !important;
    margin-top: 0.1rem !important;
  }
  .template-btn-change {
    padding: 0.35rem 0.75rem !important;
    font-size: 0.72rem !important;
    font-weight: 600 !important;
    border-radius: 0.6rem !important;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05) !important;
  }
  .template-canvas-wrapper {
    grid-area: canvas !important;
    min-height: 320px !important;
    max-height: 400px !important;
    height: 360px !important;
    padding: 0 !important;
    margin: 0 !important;
    display: flex !important;
    align-items: center !important;
    justify-content: center !important;
    background: transparent !important;
    border-radius: 0 !important;
    border: none !important;
    max-width: 100% !important;
    box-sizing: border-box !important;
  }
  .template-action-footer {
    grid-area: footer !important;
    border-top-width: 0 !important;
    padding-top: 0 !important;
    display: flex !important;
    flex-direction: column !important;
    gap: 0.35rem !important;
    width: 100% !important;
    max-width: 100% !important;
    box-sizing: border-box !important;
  }
  .template-action-btn-row {
    display: flex !important;
    flex-direction: row !important;
    flex-wrap: wrap !important;
    gap: 0.4rem !important;
    width: 100% !important;
    max-width: 100% !important;
    box-sizing: border-box !important;
  }
  .template-action-buttons {
    display: flex !important;
    flex-direction: row !important;
    gap: 0.4rem !important;
    flex: 1 1 180px !important;
  }
  .template-qr-box {
    width: 100% !important;
    padding: 0.4rem !important;
  }
  .template-btn-action {
    flex: 1 1 0% !important;
    padding: 0.45rem 0.65rem !important;
    font-size: 0.75rem !important;
    font-weight: 700 !important;
    border-radius: 0.6rem !important;
    justify-content: center !important;
  }
  .template-btn-action .btn-text-full {
    display: none !important;
  }
  .template-btn-action .btn-text-short {
    display: inline !important;
  }
  .template-helper-text {
    display: block !important;
    font-size: 0.68rem !important;
    color: #6B7280 !important;
    text-align: left !important;
  }
}
</style>
