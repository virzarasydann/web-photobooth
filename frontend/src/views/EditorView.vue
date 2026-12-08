<template>
  <div
    class="mx-auto flex max-w-7xl flex-col gap-6 p-6 font-sans text-[#153A2B]"
  >
    <!-- Judul halaman -->
    <div>
      <p
        class="mb-1 text-xs font-semibold tracking-[0.15em] text-[#7E3300] uppercase"
      >
        Studio Template
      </p>
      <h1 class="text-2xl font-extrabold md:text-3xl">
        Editor Template Photostrip
      </h1>
      <p class="mt-1 text-sm text-[#5b6b64]">
        Pilih gambar bingkai, lalu atur posisi slot foto
        dengan cara digeser (drag and drop).
      </p>
    </div>

    <!-- Toolbar -->
    <div
      class="flex flex-wrap items-center gap-3 rounded-xl border-2 border-[#153A2B] bg-white p-3 shadow-[4px_4px_0_#153A2B]"
    >
      <label
        class="cursor-pointer rounded-lg bg-[#153A2B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#2D5141]"
      >
        Pilih Gambar Template
        <input
          type="file"
          accept="image/*"
          class="hidden"
          @change="handleImageUpload"
        />
      </label>

      <div
        class="flex items-center gap-2 border-l-2 border-[#153A2B]/15 pl-3"
      >
        <span
          class="text-xs font-semibold text-[#5b6b64] uppercase"
        >
          Tambah slot
        </span>

        <!-- Tombol slot kotak -->
        <button
          type="button"
          @click="addSlot('kotak')"
          :disabled="!isBackgroundLoaded"
          class="flex items-center gap-2 rounded-lg border-2 border-[#153A2B] bg-white px-3 py-1.5 text-sm font-semibold hover:bg-[#FCC046] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white"
        >
          <svg
            viewBox="0 0 24 24"
            class="h-4 w-4"
            fill="none"
            stroke="currentColor"
            stroke-width="2.5"
          >
            <rect
              x="4"
              y="4"
              width="16"
              height="16"
              rx="2"
            />
          </svg>
          Kotak
        </button>

        <!-- Tombol slot bulat -->
        <button
          type="button"
          @click="addSlot('bulat')"
          :disabled="!isBackgroundLoaded"
          class="flex items-center gap-2 rounded-lg border-2 border-[#153A2B] bg-white px-3 py-1.5 text-sm font-semibold hover:bg-[#FCC046] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white"
        >
          <svg
            viewBox="0 0 24 24"
            class="h-4 w-4"
            fill="none"
            stroke="currentColor"
            stroke-width="2.5"
          >
            <circle cx="12" cy="12" r="8" />
          </svg>
          Bulat
        </button>

        <!-- Toggle deteksi otomatis kotak putih/transparan saat klik gambar -->
        <button
          type="button"
          @click="modeKlikArea = !modeKlikArea"
          :disabled="!isBackgroundLoaded"
          :aria-pressed="modeKlikArea"
          class="flex items-center gap-2 rounded-lg border-2 border-[#153A2B] px-3 py-1.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40"
          :class="
            modeKlikArea
              ? 'bg-[#FCC046] hover:bg-[#f5b52f]'
              : 'bg-white hover:bg-[#E6F0EB]'
          "
          title="Aktifkan agar klik pada area putih atau transparan di gambar langsung membuat slot persegi"
        >
          Klik Area Putih: {{ modeKlikArea ? 'Aktif' : 'Nonaktif' }}
        </button>
      </div>

      <div class="ml-auto flex items-center gap-2">
        <!-- Cadangan: unduh JSON lalu pasang manual -->
        <button
          type="button"
          @click="saveAndDownloadJson"
          :disabled="slots.length === 0"
          class="rounded-lg border-2 border-[#153A2B] bg-white px-4 py-2 text-sm font-semibold hover:bg-[#E6F0EB] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white"
        >
          Unduh JSON
        </button>

        <!-- Simpan ke API backend -->
        <button
          v-if="editingId"
          type="button"
          @click="batalEdit"
          :disabled="sedangMenyimpan"
          class="rounded-lg border-2 border-[#153A2B] bg-white px-4 py-2 text-sm font-semibold hover:bg-[#E6F0EB] disabled:cursor-not-allowed disabled:opacity-40"
        >
          Batal Edit
        </button>

        <button
          type="button"
          @click="simpanTemplate"
          :disabled="slots.length === 0 || sedangMenyimpan"
          class="rounded-lg border-2 border-[#153A2B] bg-[#FCC046] px-4 py-2 text-sm font-bold hover:bg-[#f5b52f] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-[#FCC046]"
        >
          {{
            sedangMenyimpan
              ? 'Menyimpan...'
              : editingId
                ? 'Perbarui Template'
                : 'Simpan Template'
          }}
        </button>
      </div>
    </div>

    <!-- Pesan hasil simpan -->
    <p
      v-if="pesanSimpan"
      class="rounded-lg border-2 px-4 py-2 text-sm font-semibold"
      :class="
        simpanBerhasil
          ? 'border-[#153A2B] bg-[#E6F0EB]'
          : 'border-[#B42318] bg-[#FDECEA] text-[#B42318]'
      "
    >
      {{ pesanSimpan }}
    </p>

    <!-- Area kerja -->
    <div
      class="grid grid-cols-1 items-start gap-6 lg:grid-cols-3"
    >
      <!-- Canvas (kiri) -->
      <div
        ref="canvasWrapperRef"
        class="flex max-h-[85vh] min-h-[500px] overflow-auto rounded-xl border-2 border-[#153A2B] bg-[#FBF7EC] bg-[radial-gradient(#d8d0b8_1px,transparent_1px)] bg-[length:16px_16px] p-4 shadow-[4px_4px_0_#153A2B] lg:col-span-2"
      >
        <div
          v-show="isBackgroundLoaded"
          id="canvas-container"
          class="m-auto bg-white shadow-[0_4px_16px_rgba(21,58,43,0.25)]"
          :class="modeKlikArea ? 'cursor-crosshair' : ''"
        ></div>

        <div
          v-if="!isBackgroundLoaded"
          class="m-auto rounded-lg border-2 border-dashed border-[#153A2B]/40 bg-white/70 px-8 py-6 text-center text-sm text-[#5b6b64]"
        >
          Belum ada gambar. Klik
          <b class="text-[#153A2B]">
            Pilih Gambar Template
          </b>
          untuk mulai.
        </div>
      </div>

      <!-- Daftar slot (kanan) -->
      <div
        class="flex flex-col gap-4 rounded-xl border-2 border-[#153A2B] bg-white p-5 shadow-[4px_4px_0_#153A2B]"
      >
        <!-- Data template baru -->
        <div class="flex flex-col gap-3">
          <label class="text-xs font-semibold">
            Nama Template
            <input
              v-model="templateName"
              type="text"
              maxlength="20"
              placeholder="Contoh: Midnight Party"
              class="mt-1 w-full rounded-lg border-2 border-[#dce8e2] px-3 py-2 text-sm font-normal outline-none focus:border-[#153A2B]"
            />
          </label>
          <label class="text-xs font-semibold">
            Deskripsi
            <input
              v-model="templateDescription"
              type="text"
              placeholder="Contoh: Strip 4 foto bertema pesta"
              class="mt-1 w-full rounded-lg border-2 border-[#dce8e2] px-3 py-2 text-sm font-normal outline-none focus:border-[#153A2B]"
            />
          </label>
          <label class="flex items-center gap-2 text-xs font-semibold">
            <input
              v-model="templateIsOverlay"
              type="checkbox"
              class="h-4 w-4 accent-[#153A2B]"
            />
            Bingkai overlay di atas foto (PNG transparan)
          </label>
          <template v-if="isSuperAdmin">
            <label class="text-xs font-semibold">
              Status
              <select
                v-model="templateStatus"
                class="mt-1 w-full rounded-lg border-2 border-[#dce8e2] bg-white px-3 py-2 text-sm font-normal outline-none focus:border-[#153A2B]"
              >
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="disabled">Disabled</option>
              </select>
            </label>
            <label class="text-xs font-semibold">
              Akses Pengguna
              <select
                v-model="templateAccessLevel"
                class="mt-1 w-full rounded-lg border-2 border-[#dce8e2] bg-white px-3 py-2 text-sm font-normal outline-none focus:border-[#153A2B]"
              >
                <option value="user">User Login</option>
                <option value="guest">Guest dan User</option>
              </select>
            </label>
          </template>
        </div>

        <h2
          class="border-b-2 border-[#153A2B]/15 pb-2 font-bold"
        >
          Slot Foto ({{ slots.length }})
        </h2>

        <p
          v-if="slots.length === 0"
          class="text-xs text-[#5b6b64]"
        >
          Belum ada slot. Pilih gambar dulu, lalu klik
          tombol Kotak atau Bulat di atas.
        </p>

        <div
          class="flex max-h-[320px] flex-col gap-2 overflow-y-auto"
        >
          <div
            v-for="(slotItem, index) in slots"
            :key="slotItem.id"
            @click="pilihSlot(slotItem.id)"
            class="cursor-pointer rounded-lg border-2 p-3 text-xs"
            :class="
              slotItem.id === slotTerpilih
                ? 'border-[#153A2B] bg-[#FFF3D6]'
                : 'border-[#dce8e2] bg-white hover:border-[#153A2B]/50'
            "
          >
            <div class="flex items-center justify-between">
              <span class="font-bold">
                Slot {{ index + 1 }} ·
                {{
                  slotItem.bentuk === 'bulat'
                    ? 'Bulat'
                    : 'Kotak'
                }}
              </span>
              <div class="flex items-center gap-3">
                <button
                  type="button"
                  @click.stop="duplicateSlot(index)"
                  class="font-semibold text-[#153A2B] hover:underline"
                >
                  Duplikat
                </button>
                <button
                  type="button"
                  @click.stop="removeSlot(index)"
                  class="font-semibold text-[#B42318] hover:underline"
                >
                  Hapus
                </button>
              </div>
            </div>
            <p class="mt-1 font-mono text-[#5b6b64]">
              x {{ slotItem.x }} · y {{ slotItem.y }} ·
              {{ slotItem.width }}×{{ slotItem.height }}
            </p>
          </div>
        </div>

        <!-- Hasil JSON, dilipat supaya tidak memenuhi layar -->
        <details class="text-xs">
          <summary class="cursor-pointer font-semibold">
            Lihat JSON template baru
          </summary>
          <pre
            class="mt-2 max-h-[220px] overflow-auto rounded-lg border-2 border-[#dce8e2] bg-[#F3FAF6] p-3 font-mono text-[11px]"
            >{{
              JSON.stringify(buatTemplateBaru(), null, 2)
            }}</pre>
        </details>
      </div>
    </div>

    <!-- Daftar Template dari API -->
    <div
      class="rounded-xl border-2 border-[#153A2B] bg-white p-5 shadow-[4px_4px_0_#153A2B]"
    >
      <h2
        class="mb-4 border-b-2 border-[#153A2B]/15 pb-2 font-bold"
      >
        Daftar Template ({{ daftarTemplate.length }})
      </h2>

      <p v-if="sedangMemuatDaftar" class="py-6 text-center text-sm text-[#5b6b64]">
        Memuat daftar template...
      </p>

      <div
        v-else-if="errorDaftar"
        class="flex flex-col items-center gap-2 py-6 text-center text-sm text-[#B42318]"
      >
        <p>{{ errorDaftar }}</p>
        <button
          type="button"
          @click="muatDaftarTemplate"
          class="rounded-lg border-2 border-[#153A2B] bg-white px-3 py-1.5 text-xs font-semibold text-[#153A2B] hover:bg-[#FCC046]"
        >
          Coba Lagi
        </button>
      </div>

      <p
        v-else-if="daftarTemplate.length === 0"
        class="py-6 text-center text-sm text-[#5b6b64]"
      >
        Belum ada template tersimpan.
      </p>

      <div v-else class="overflow-x-auto">
        <table
          class="w-full min-w-[44rem] text-left text-sm"
        >
          <thead>
            <tr class="bg-[#E6F0EB]">
              <th class="px-4 py-3 font-semibold">No</th>
              <th class="px-4 py-3 font-semibold">
                Gambar
              </th>
              <th class="px-4 py-3 font-semibold">Nama</th>
              <th class="px-4 py-3 font-semibold">
                Deskripsi
              </th>
              <th
                class="px-4 py-3 text-center font-semibold"
              >
                Jumlah Slot
              </th>
              <th class="px-4 py-3 text-center font-semibold">
                Status
              </th>
              <th
                v-if="isSuperAdmin"
                class="px-4 py-3 text-center font-semibold"
              >
                Akses
              </th>
              <th
                class="px-4 py-3 text-center font-semibold"
              >
                Aksi
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="(item, index) in daftarTemplate"
              :key="item.id"
              class="border-t border-[#dce8e2]"
            >
              <td class="px-4 py-3">{{ index + 1 }}</td>
              <td class="px-4 py-3">
                <img
                  :src="item.backgroundUrl"
                  :alt="item.name"
                  class="h-14 w-10 rounded border border-[#dce8e2] object-cover"
                />
              </td>
              <td class="px-4 py-3 font-semibold">
                {{ item.name }}
              </td>
              <td class="px-4 py-3 text-[#5b6b64]">
                {{ item.description }}
              </td>
              <td class="px-4 py-3 text-center">
                {{ item.slot }}
              </td>
              <td class="px-4 py-3 text-center">
                <select
                  v-if="isSuperAdmin"
                  :value="item.status"
                  @change="ubahStatusTemplate(item, $event.target.value)"
                  class="rounded-lg border-2 border-[#dce8e2] bg-white px-2 py-1 text-xs font-semibold outline-none focus:border-[#153A2B]"
                >
                  <option value="draft">draft</option>
                  <option value="published">published</option>
                  <option value="disabled">disabled</option>
                </select>
                <span v-else class="text-xs font-semibold uppercase">
                  {{ item.status }}
                </span>
              </td>
              <td v-if="isSuperAdmin" class="px-4 py-3 text-center">
                <select
                  :value="item.accessLevel"
                  @change="ubahAksesTemplate(item, $event.target.value)"
                  class="rounded-lg border-2 border-[#dce8e2] bg-white px-2 py-1 text-xs font-semibold outline-none focus:border-[#153A2B]"
                >
                  <option value="user">user</option>
                  <option value="guest">guest</option>
                </select>
              </td>
              <td class="px-4 py-3 text-center">
                <div class="flex items-center justify-center gap-1.5">
                  <button
                    type="button"
                    @click="bukaPreview(item)"
                    class="rounded-lg border-2 border-[#153A2B] px-3 py-1.5 text-xs font-semibold hover:bg-[#FCC046]"
                  >
                    Preview
                  </button>
                  <button
                    type="button"
                    @click="mulaiEditTemplate(item)"
                    class="rounded-lg border-2 border-[#153A2B] px-3 py-1.5 text-xs font-semibold hover:bg-[#E6F0EB]"
                  >
                    Edit
                  </button>
                  <button
                    v-if="isSuperAdmin || item.status === 'draft'"
                    type="button"
                    @click="hapusTemplateItem(item)"
                    class="rounded-lg border-2 border-[#B42318] px-3 py-1.5 text-xs font-semibold text-[#B42318] hover:bg-[#FDECEA]"
                  >
                    Hapus
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Popup Preview Template -->
    <div
      v-if="templateDipilih"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      @click.self="tutupPreview"
    >
      <div
        class="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-xl border-2 border-[#153A2B] bg-white p-5 shadow-[6px_6px_0_#153A2B]"
      >
        <div
          class="mb-3 flex items-start justify-between gap-3"
        >
          <div>
            <h3 class="font-bold">
              {{ templateDipilih.name }}
            </h3>
            <p class="text-xs text-[#5b6b64]">
              {{ templateDipilih.description }} ·
              {{ templateDipilih.slot }} slot
            </p>
          </div>
          <button
            type="button"
            @click="tutupPreview"
            class="text-sm font-semibold text-[#B42318] hover:underline"
          >
            Tutup
          </button>
        </div>

        <!-- Gambar template, kotak slot ditumpuk di atasnya -->
        <div class="relative mx-auto w-fit">
          <img
            :src="templateDipilih.backgroundUrl"
            :alt="templateDipilih.name"
            class="block max-h-[65vh] w-auto rounded border border-[#dce8e2]"
            @load="gambarSelesaiDimuat"
          />

          <div v-if="lebarAsli > 0">
            <div
              v-for="(s, i) in templateDipilih.slotsConfig"
              :key="i"
              class="absolute flex items-center justify-center border-2 border-[#153A2B] bg-[#FCC046]/50 text-xs font-bold"
              :class="
                s.shape === 'circle' ? 'rounded-full' : ''
              "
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

        <p
          v-if="!templateDipilih.slotsConfig"
          class="mt-3 text-center text-xs text-[#5b6b64] italic"
        >
          Template ini belum punya data posisi slot.
        </p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import Konva from 'konva'
import { ROLE } from '@/config/authConfig.js'
import { getUserRole } from '@/utils/authToken.js'
import {
  createTemplate,
  deleteTemplate,
  fetchManageTemplates,
  fetchMyTemplates,
  updateTemplate,
} from '@/utils/templatesApi.js'
import {
  computeDuplicateSlotRect,
  detectLightOrTransparentBox,
} from '@/utils/slotRegionDetect.js'

const isSuperAdmin = computed(
  () => getUserRole() === ROLE.SUPER_ADMIN,
)

const daftarTemplate = ref([])
const sedangMemuatDaftar = ref(true)
const errorDaftar = ref('')

const editingId = ref(null)
const editingBackgroundUrl = ref('')
const isBackgroundLoaded = ref(false)
const templateName = ref('')
const templateDescription = ref('')
const templateIsOverlay = ref(false)
const templateStatus = ref('draft')
const templateAccessLevel = ref('user')
const backgroundFileName = ref('template-1.png')

// File gambar yang dipilih, dan status proses simpan
let fileGambar = null
const sedangMenyimpan = ref(false)
const pesanSimpan = ref('')
const simpanBerhasil = ref(false)

// Data slot yang tampil di panel kanan
const slots = ref([])
// id slot yang sedang dipilih
const slotTerpilih = ref(null)

let stage = null
let layer = null
let transformer = null
// Menyimpan objek Konva tiap slot, kuncinya adalah id slot
let daftarNode = {}

// Data untuk popup preview template
const templateDipilih = ref(null)
const lebarAsli = ref(0)
const tinggiAsli = ref(0)

// Buka popup preview
const bukaPreview = (item) => {
  lebarAsli.value = 0
  tinggiAsli.value = 0
  templateDipilih.value = item
}

// Tutup popup preview
const tutupPreview = () => {
  templateDipilih.value = null
}

// Setelah gambar tampil, ambil ukuran aslinya
// supaya posisi kotak slot bisa dihitung dengan benar
const gambarSelesaiDimuat = (e) => {
  lebarAsli.value = e.target.naturalWidth
  tinggiAsli.value = e.target.naturalHeight
}

// 1. Handle Upload Gambar Background
const canvasWrapperRef = ref(null)
const modeKlikArea = ref(true)
let previewObjectUrl = null
let editLoadGen = 0
let nativeImageWidth = 600
let nativeImageHeight = 800
let stageScale = 1
let wrapperResizeObserver = null
let bgPixelData = null
let bgPixelScale = 1
let nextSlotId = 1

const prepareBackgroundPixelData = (bgImg, width, height) => {
  bgPixelData = null
  bgPixelScale = 1
  try {
    const maxSide = 1024
    const scale = Math.min(1, maxSide / Math.max(width, height))
    const workW = Math.max(1, Math.round(width * scale))
    const workH = Math.max(1, Math.round(height * scale))
    const offscreen = document.createElement('canvas')
    offscreen.width = workW
    offscreen.height = workH
    const ctx = offscreen.getContext('2d', {
      willReadFrequently: true,
    })
    if (!ctx) return
    ctx.drawImage(bgImg, 0, 0, workW, workH)
    bgPixelData = ctx.getImageData(0, 0, workW, workH)
    bgPixelScale = scale
  } catch {
    bgPixelData = null
  }
}

const computeFitScale = (width, height) => {
  const wrapper = canvasWrapperRef.value
  const availWidth = Math.max(
    240,
    (wrapper?.clientWidth || 640) - 40,
  )
  const maxHeightFromViewport =
    typeof window !== 'undefined'
      ? Math.floor(window.innerHeight * 0.85) - 40
      : 680
  const availHeight = Math.max(420, maxHeightFromViewport)
  return Math.min(availWidth / width, availHeight / height, 1)
}

const syncSlotVisualStroke = () => {
  const strokeWidth = Math.max(1.5, 2 / stageScale)
  const dash = [8 / stageScale, 4 / stageScale]
  Object.values(daftarNode).forEach((node) => {
    node.strokeWidth(strokeWidth)
    node.dash(dash)
  })
}

const fitStageToWrapper = () => {
  if (!stage || !nativeImageWidth || !nativeImageHeight) return
  stageScale = computeFitScale(
    nativeImageWidth,
    nativeImageHeight,
  )
  stage.width(Math.max(1, Math.round(nativeImageWidth * stageScale)))
  stage.height(Math.max(1, Math.round(nativeImageHeight * stageScale)))
  stage.scale({ x: stageScale, y: stageScale })
  syncSlotVisualStroke()
  layer?.batchDraw()
}

const revokePreviewObjectUrl = () => {
  if (previewObjectUrl) {
    URL.revokeObjectURL(previewObjectUrl)
    previewObjectUrl = null
  }
}

const MAX_UPLOAD_BYTES = 50 * 1024 * 1024

const handleImageUpload = (e) => {
  const file = e.target.files[0]
  if (!file) return

  if (file.size > MAX_UPLOAD_BYTES) {
    simpanBerhasil.value = false
    pesanSimpan.value =
      'Ukuran file gambar melebihi batas 50 MB. Perkecil ukuran file lalu pilih ulang.'
    e.target.value = ''
    return
  }

  pesanSimpan.value = ''
  revokePreviewObjectUrl()
  editLoadGen += 1
  fileGambar = file
  backgroundFileName.value = file.name
  const url = URL.createObjectURL(file)
  previewObjectUrl = url
  const imgObj = new Image()

  imgObj.src = url
  imgObj.onload = () => {
    initKonvaStage(imgObj)
  }
}

// 2. Inisialisasi Canvas Konva
const initKonvaStage = (bgImg) => {
  // Bersihkan canvas lama jika ada
  if (stage) stage.destroy()
  slots.value = []
  daftarNode = {}
  slotTerpilih.value = null

  const width = bgImg.naturalWidth || 600
  const height = bgImg.naturalHeight || 800
  nativeImageWidth = width
  nativeImageHeight = height
  stageScale = computeFitScale(width, height)
  prepareBackgroundPixelData(bgImg, width, height)

  // Buat Stage & Layer dengan skala fit-to-preview (koordinat slot tetap piksel asli)
  stage = new Konva.Stage({
    container: 'canvas-container',
    width: Math.max(1, Math.round(width * stageScale)),
    height: Math.max(1, Math.round(height * stageScale)),
  })
  stage.scale({ x: stageScale, y: stageScale })

  layer = new Konva.Layer()
  stage.add(layer)

  // Tambah Gambar Background dalam ukuran asli gambar
  const bgKonva = new Konva.Image({
    x: 0,
    y: 0,
    image: bgImg,
    width: width,
    height: height,
  })
  layer.add(bgKonva)

  // Transformer untuk mengubah ukuran slot
  transformer = new Konva.Transformer({
    rotateEnabled: false,
    keepRatio: false,
    boundBoxFunc: (oldBox, newBox) => {
      const minBoxPx = Math.max(12, 30 * stageScale)
      if (
        newBox.width < minBoxPx ||
        newBox.height < minBoxPx
      ) {
        return oldBox
      }
      return newBox
    },
  })
  layer.add(transformer)

  // Klik background: deteksi kotak putih/transparan jika mode aktif, atau batalkan pilihan
  stage.on('click tap', (e) => {
    if (e.target !== bgKonva) return

    if (modeKlikArea.value && bgPixelData) {
      const pointer = stage.getPointerPosition()
      if (pointer) {
        const nativeX = pointer.x / stageScale
        const nativeY = pointer.y / stageScale
        const detected = detectLightOrTransparentBox(
          bgPixelData,
          nativeX * bgPixelScale,
          nativeY * bgPixelScale,
        )
        if (detected.ok) {
          const rect = {
            x: Math.max(0, Math.round(detected.x / bgPixelScale)),
            y: Math.max(0, Math.round(detected.y / bgPixelScale)),
            width: Math.max(
              30,
              Math.round(detected.width / bgPixelScale),
            ),
            height: Math.max(
              30,
              Math.round(detected.height / bgPixelScale),
            ),
          }
          // Jika slot dengan posisi hampir sama sudah ada, pilih slot tersebut
          const existing = slots.value.find(
            (s) =>
              Math.abs(s.x - rect.x) <= 15 &&
              Math.abs(s.y - rect.y) <= 15 &&
              Math.abs(s.width - rect.width) <= 20 &&
              Math.abs(s.height - rect.height) <= 20,
          )
          if (existing) {
            pilihSlot(existing.id)
            return
          }
          pesanSimpan.value = ''
          createSlotNode({
            bentuk: 'kotak',
            x: rect.x,
            y: rect.y,
            width: rect.width,
            height: rect.height,
            selectAfter: true,
          })
          return
        }
        if (detected.reason === 'too-large') {
          simpanBerhasil.value = false
          pesanSimpan.value =
            'Area putih terhubung ke tepi gambar. Klik di dalam kotak foto yang dibatasi bingkai, atau tambah slot manual.'
        } else if (detected.reason === 'too-small') {
          simpanBerhasil.value = false
          pesanSimpan.value =
            'Area yang diklik terlalu kecil untuk dijadikan slot.'
        }
      }
    }

    transformer.nodes([])
    slotTerpilih.value = null
    layer.batchDraw()
  })

  isBackgroundLoaded.value = true
  layer.batchDraw()
}

// 3. Pilih satu slot (dari klik di canvas atau di daftar kanan)
const pilihSlot = (slotId) => {
  const item = slots.value.find((s) => s.id === slotId)
  const node = daftarNode[slotId]
  if (!item || !node) return

  if (item.bentuk === 'bulat') {
    // Lingkaran: ukuran harus tetap bulat, jadi hanya pojok yang aktif
    transformer.keepRatio(true)
    transformer.enabledAnchors([
      'top-left',
      'top-right',
      'bottom-left',
      'bottom-right',
    ])
  } else {
    // Kotak: bebas diubah lebar dan tingginya
    transformer.keepRatio(false)
    transformer.enabledAnchors([
      'top-left',
      'top-center',
      'top-right',
      'middle-left',
      'middle-right',
      'bottom-left',
      'bottom-center',
      'bottom-right',
    ])
  }

  transformer.nodes([node])
  slotTerpilih.value = slotId
  layer.batchDraw()
}

const createSlotNode = ({
  bentuk,
  x,
  y,
  width,
  height,
  selectAfter = true,
}) => {
  if (!layer) return null

  const slotId = nextSlotId++
  const strokeWidth = Math.max(1.5, 2 / stageScale)
  const dash = [8 / stageScale, 4 / stageScale]
  let node = null

  if (bentuk === 'bulat') {
    const radius = Math.max(
      15,
      Math.round(Math.min(width, height) / 2),
    )
    node = new Konva.Circle({
      x: Math.round(x + radius),
      y: Math.round(y + radius),
      radius,
      fill: 'rgba(252, 192, 70, 0.45)',
      stroke: '#153A2B',
      strokeWidth,
      dash,
      draggable: true,
    })
  } else {
    node = new Konva.Rect({
      x: Math.round(x),
      y: Math.round(y),
      width: Math.max(30, Math.round(width)),
      height: Math.max(30, Math.round(height)),
      fill: 'rgba(252, 192, 70, 0.45)',
      stroke: '#153A2B',
      strokeWidth,
      dash,
      draggable: true,
    })
  }

  node.on('click tap', () => pilihSlot(slotId))
  node.on('dragstart', () => pilihSlot(slotId))
  node.on('dragend', () => updateSlotState(slotId))
  node.on('transformend', () => {
    if (bentuk === 'bulat') {
      const radiusBaru = node.radius() * node.scaleX()
      node.radius(Math.round(Math.max(15, radiusBaru)))
    } else {
      const lebarBaru = node.width() * node.scaleX()
      const tinggiBaru = node.height() * node.scaleY()
      node.width(Math.round(Math.max(30, lebarBaru)))
      node.height(Math.round(Math.max(30, tinggiBaru)))
    }
    node.scaleX(1)
    node.scaleY(1)
    updateSlotState(slotId)
  })

  layer.add(node)
  daftarNode[slotId] = node
  slots.value.push({
    id: slotId,
    bentuk,
    x: 0,
    y: 0,
    width: 0,
    height: 0,
  })
  updateSlotState(slotId)
  if (selectAfter) {
    pilihSlot(slotId)
  }
  return slotId
}

// 4. Tambah slot baru, bentuknya 'kotak' atau 'bulat'
const addSlot = (bentuk) => {
  if (!layer) return

  const step = Math.round(
    Math.max(
      16,
      Math.min(nativeImageWidth, nativeImageHeight) * 0.03,
    ),
  )
  const geser = slots.value.length * step

  if (bentuk === 'bulat') {
    const diameter = Math.round(
      Math.max(
        60,
        Math.min(nativeImageWidth, nativeImageHeight) * 0.28,
      ),
    )
    const x = Math.min(
      step + geser,
      Math.max(0, nativeImageWidth - diameter),
    )
    const y = Math.min(
      step + geser,
      Math.max(0, nativeImageHeight - diameter),
    )
    createSlotNode({
      bentuk: 'bulat',
      x,
      y,
      width: diameter,
      height: diameter,
      selectAfter: true,
    })
  } else {
    const defaultW = Math.round(
      Math.max(60, nativeImageWidth * 0.45),
    )
    const defaultH = Math.round(
      Math.max(
        60,
        Math.min(nativeImageHeight * 0.22, defaultW * 0.75),
      ),
    )
    const x = Math.min(
      step + geser,
      Math.max(0, nativeImageWidth - defaultW),
    )
    const y = Math.min(
      step + geser,
      Math.max(0, nativeImageHeight - defaultH),
    )
    createSlotNode({
      bentuk: 'kotak',
      x,
      y,
      width: defaultW,
      height: defaultH,
      selectAfter: true,
    })
  }
}

// Duplikasi slot dengan ukuran persis sama untuk menjaga konsistensi bingkai
const duplicateSlot = (index) => {
  const source = slots.value[index]
  if (!source || !layer) return
  const nextRect = computeDuplicateSlotRect(
    source,
    nativeImageWidth,
    nativeImageHeight,
  )
  createSlotNode({
    bentuk: source.bentuk,
    x: nextRect.x,
    y: nextRect.y,
    width: nextRect.width,
    height: nextRect.height,
    selectAfter: true,
  })
}

// Salin posisi dan ukuran dari objek Konva ke data Vue
const updateSlotState = (slotId) => {
  const item = slots.value.find((s) => s.id === slotId)
  const node = daftarNode[slotId]
  if (!item || !node) return

  if (item.bentuk === 'bulat') {
    // Titik tengah diubah menjadi pojok kiri atas
    const radius = node.radius()
    item.x = Math.round(node.x() - radius)
    item.y = Math.round(node.y() - radius)
    item.width = Math.round(radius * 2)
    item.height = Math.round(radius * 2)
  } else {
    item.x = Math.round(node.x())
    item.y = Math.round(node.y())
    item.width = Math.round(node.width())
    item.height = Math.round(node.height())
  }
}

// Hapus Slot
const removeSlot = (index) => {
  const target = slots.value[index]
  if (!target) return

  daftarNode[target.id].destroy()
  delete daftarNode[target.id]
  transformer.nodes([])
  slotTerpilih.value = null
  slots.value.splice(index, 1)
  layer.batchDraw()
}

// Susun data satu template baru dari yang sedang diedit
const buatTemplateBaru = (
  daftarLama = daftarTemplate.value,
  namaGambar = backgroundFileName.value,
) => {
  return {
    id: editingId.value || daftarLama.length + 1,
    name: templateName.value || 'Template Baru',
    description: templateDescription.value,
    backgroundUrl:
      editingBackgroundUrl.value || `/template/${namaGambar}`,
    slot: slots.value.length,
    isOverlay: templateIsOverlay.value,
    slotsConfig: slots.value.map((s, idx) => ({
      slotIndex: idx + 1,
      shape: s.bentuk === 'bulat' ? 'circle' : 'rect',
      x: s.x,
      y: s.y,
      width: s.width,
      height: s.height,
    })),
  }
}

// Isi file JSON yang diunduh = semua template lama + template baru (cadangan)
const generateJsonOutput = () => {
  return [...daftarTemplate.value, buatTemplateBaru()]
}

// 5. Unduh File JSON (cadangan)
const saveAndDownloadJson = () => {
  const dataStr =
    'data:text/json;charset=utf-8,' +
    encodeURIComponent(
      JSON.stringify(generateJsonOutput(), null, 2),
    )
  const downloadAnchor = document.createElement('a')
  downloadAnchor.setAttribute('href', dataStr)
  downloadAnchor.setAttribute(
    'download',
    'template-photo.json',
  )
  document.body.appendChild(downloadAnchor)
  downloadAnchor.click()
  downloadAnchor.remove()
}

const muatDaftarTemplate = async () => {
  sedangMemuatDaftar.value = true
  errorDaftar.value = ''
  try {
    daftarTemplate.value = isSuperAdmin.value
      ? await fetchManageTemplates()
      : await fetchMyTemplates()
  } catch (err) {
    daftarTemplate.value = []
    errorDaftar.value =
      err?.message ||
      'Gagal memuat daftar template dari server. Coba muat ulang.'
  } finally {
    sedangMemuatDaftar.value = false
  }
}

const muatSlotDariConfig = (configs) => {
  if (!Array.isArray(configs) || !layer) return
  for (let i = 0; i < configs.length; i++) {
    const cfg = configs[i]
    createSlotNode({
      bentuk: cfg.shape === 'circle' ? 'bulat' : 'kotak',
      x: Number(cfg.x) || 0,
      y: Number(cfg.y) || 0,
      width: Number(cfg.width) || 60,
      height: Number(cfg.height) || 60,
      selectAfter: false,
    })
  }
  layer.batchDraw()
}

const mulaiEditTemplate = (item) => {
  revokePreviewObjectUrl()
  const loadGen = ++editLoadGen
  editingId.value = item.id
  editingBackgroundUrl.value =
    item.rawBackgroundUrl || item.backgroundUrl || ''
  fileGambar = null
  templateName.value = item.name || ''
  templateDescription.value = item.description || ''
  templateIsOverlay.value = Boolean(item.isOverlay)
  templateStatus.value = item.status || 'draft'
  templateAccessLevel.value = item.accessLevel || 'user'
  pesanSimpan.value = ''

  if (item.backgroundUrl) {
    const imgObj = new Image()
    imgObj.crossOrigin = 'Anonymous'
    imgObj.onload = () => {
      if (loadGen !== editLoadGen) return
      initKonvaStage(imgObj)
      muatSlotDariConfig(item.slotsConfig)
    }
    imgObj.onerror = () => {
      if (loadGen !== editLoadGen) return
      simpanBerhasil.value = false
      pesanSimpan.value =
        'Gagal memuat gambar background template. Unggah ulang gambar jika ingin menggantinya.'
    }
    imgObj.src = item.backgroundUrl
  }
}

const batalEdit = () => {
  revokePreviewObjectUrl()
  bgPixelData = null
  editLoadGen += 1
  editingId.value = null
  editingBackgroundUrl.value = ''
  fileGambar = null
  templateName.value = ''
  templateDescription.value = ''
  templateIsOverlay.value = false
  templateStatus.value = 'draft'
  templateAccessLevel.value = 'user'
  pesanSimpan.value = ''
  if (stage) {
    stage.destroy()
    stage = null
    layer = null
    transformer = null
  }
  slots.value = []
  daftarNode = {}
  slotTerpilih.value = null
  isBackgroundLoaded.value = false
}

// 6. Simpan template ke API backend (POST baru, PATCH edit)
const simpanTemplate = async () => {
  if (slots.value.length === 0) return

  const namaTrim = templateName.value.trim()
  if (!namaTrim) {
    simpanBerhasil.value = false
    pesanSimpan.value = 'Nama template wajib diisi sebelum menyimpan.'
    return
  }
  if (namaTrim.length > 20) {
    simpanBerhasil.value = false
    pesanSimpan.value = 'Nama template maksimal 20 karakter.'
    return
  }
  if (!editingId.value && !fileGambar) {
    simpanBerhasil.value = false
    pesanSimpan.value =
      'Pilih gambar background template terlebih dahulu.'
    return
  }

  sedangMenyimpan.value = true
  pesanSimpan.value = ''

  try {
    const slotConfigsPayload = slots.value.map((s, idx) => ({
      slotIndex: idx + 1,
      shape: s.bentuk === 'bulat' ? 'circle' : 'rect',
      x: s.x,
      y: s.y,
      width: s.width,
      height: s.height,
    }))

    const formData = new FormData()
    formData.append('name', namaTrim)
    formData.append(
      'description',
      templateDescription.value.trim(),
    )
    formData.append('slot', String(slots.value.length))
    formData.append('isOverlay', String(templateIsOverlay.value))
    formData.append(
      'slotConfigs',
      JSON.stringify(slotConfigsPayload),
    )

    if (fileGambar) {
      formData.append('background', fileGambar)
    }

    if (isSuperAdmin.value) {
      formData.append('status', templateStatus.value)
      formData.append('accessLevel', templateAccessLevel.value)
    }

    const hasil = editingId.value
      ? await updateTemplate(editingId.value, formData)
      : await createTemplate(formData)

    simpanBerhasil.value = true
    pesanSimpan.value = editingId.value
      ? `Template "${hasil.name}" berhasil diperbarui.`
      : `Template "${hasil.name}" tersimpan sebagai ${hasil.status}.`

    await muatDaftarTemplate()
    editingId.value = hasil.id
    editingBackgroundUrl.value =
      hasil.rawBackgroundUrl || editingBackgroundUrl.value
    fileGambar = null
  } catch (error) {
    simpanBerhasil.value = false
    pesanSimpan.value = `Gagal menyimpan template: ${error?.message || 'Terjadi kesalahan pada server.'}`
  } finally {
    sedangMenyimpan.value = false
  }
}

const ubahStatusTemplate = async (item, statusBaru) => {
  if (!isSuperAdmin.value) return
  pesanSimpan.value = ''
  try {
    const fd = new FormData()
    fd.append('status', statusBaru)
    await updateTemplate(item.id, fd)
    simpanBerhasil.value = true
    pesanSimpan.value = `Status template "${item.name}" diubah menjadi ${statusBaru}.`
    await muatDaftarTemplate()
  } catch (error) {
    simpanBerhasil.value = false
    pesanSimpan.value = `Gagal mengubah status template: ${error?.message || 'Coba lagi.'}`
    await muatDaftarTemplate()
  }
}

const ubahAksesTemplate = async (item, aksesBaru) => {
  if (!isSuperAdmin.value) return
  pesanSimpan.value = ''
  try {
    const fd = new FormData()
    fd.append('accessLevel', aksesBaru)
    await updateTemplate(item.id, fd)
    simpanBerhasil.value = true
    pesanSimpan.value = `Akses template "${item.name}" diubah menjadi ${aksesBaru}.`
    await muatDaftarTemplate()
  } catch (error) {
    simpanBerhasil.value = false
    pesanSimpan.value = `Gagal mengubah akses template: ${error?.message || 'Coba lagi.'}`
    await muatDaftarTemplate()
  }
}

const hapusTemplateItem = async (item) => {
  pesanSimpan.value = ''
  try {
    await deleteTemplate(item.id)
    if (editingId.value === item.id) {
      batalEdit()
    }
    simpanBerhasil.value = true
    pesanSimpan.value = `Template "${item.name}" berhasil dihapus.`
    await muatDaftarTemplate()
  } catch (error) {
    simpanBerhasil.value = false
    pesanSimpan.value = `Gagal menghapus template: ${error?.message || 'Coba lagi.'}`
  }
}

onMounted(() => {
  muatDaftarTemplate()
  if (
    typeof ResizeObserver !== 'undefined' &&
    canvasWrapperRef.value
  ) {
    wrapperResizeObserver = new ResizeObserver(() => {
      fitStageToWrapper()
    })
    wrapperResizeObserver.observe(canvasWrapperRef.value)
  }
  window.addEventListener('resize', fitStageToWrapper)
})

onUnmounted(() => {
  revokePreviewObjectUrl()
  bgPixelData = null
  if (wrapperResizeObserver) {
    wrapperResizeObserver.disconnect()
    wrapperResizeObserver = null
  }
  window.removeEventListener('resize', fitStageToWrapper)
  if (stage) stage.destroy()
})
</script>
