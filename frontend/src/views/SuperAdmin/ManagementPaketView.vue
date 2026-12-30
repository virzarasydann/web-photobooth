<template>
  <div class="px-4 pb-8 md:px-6">
    <section class="mt-3">
      <div
        class="flex flex-col gap-3 md:flex-row md:items-start md:justify-between"
      >
        <h1
          class="text-2xl font-bold text-[#2F523E] md:text-3xl"
        >
          Manajemen Paket
        </h1>

        <div
          class="flex w-full flex-col gap-2 md:w-auto md:items-end"
        >
          <TombolPrimer
            class="w-full md:w-40"
            :disabled="
              isLoading || Boolean(loadError) || penuh
            "
            @click="bukaModal()"
          >
            + Tambah Paket
          </TombolPrimer>
          <p
            v-if="penuh"
            class="text-center text-sm font-semibold text-gray-500 md:text-right"
          >
            {{ PESAN_PENUH }}
          </p>
        </div>
      </div>

      <p class="mt-2 text-gray-600">
        Kelola paket sewa photobooth untuk mitra bisnis.
        Paket berstatus Aktif tampil di halaman Paket.
      </p>
    </section>

    <PesanGalat :pesan="statusError" class="mt-6" />

    <section class="w-full mt-10 min-w-0">
      <div
        class="rounded-2xl overflow-x-auto border border-gray-200 shadow-sm"
      >
        <p v-if="isLoading" role="status" class="sr-only">
          Memuat data paket...
        </p>
        <table class="w-full">
          <thead class="bg-white">
            <tr class="text-gray-500">
              <th v-for="kolom in KOLOM" :key="kolom.label">
                {{ kolom.judul }}
              </th>
            </tr>
          </thead>
          <tbody class="bg-white">
            <template v-if="isLoading">
              <tr
                v-for="n in 3"
                :key="n"
                aria-hidden="true"
              >
                <td
                  v-for="kolom in KOLOM"
                  :key="kolom.label"
                  :data-label="kolom.label"
                >
                  <SkeletonBox :class="kolom.skeleton" />
                </td>
              </tr>
            </template>

            <tr v-else-if="loadError" role="alert">
              <td
                :colspan="KOLOM.length"
                class="px-4 py-8 text-center text-red-600"
              >
                {{ loadError }}
                <button
                  type="button"
                  @click="muatPaket"
                  class="ml-2 cursor-pointer underline"
                >
                  Coba lagi
                </button>
              </td>
            </tr>

            <tr v-else-if="pakets.length === 0">
              <td
                :colspan="KOLOM.length"
                class="px-4 py-8 text-center text-gray-500"
              >
                Belum ada paket. Klik "+ Tambah Paket" untuk
                membuat paket pertama.
              </td>
            </tr>

            <template v-else>
              <tr
                v-for="(paket, index) in pakets"
                :key="paket.id"
              >
                <td
                  data-label="No"
                  class="table-data-number"
                >
                  {{ String(index + 1).padStart(2, '0') }}
                </td>
                <td
                  data-label="Nama Paket"
                  class="table-data-name"
                >
                  {{ paket.name }}
                  <span
                    v-if="paket.populer"
                    class="ml-1 rounded-full bg-[#2F523E] px-2 py-0.5 text-xs font-semibold text-white"
                  >
                    Populer
                  </span>
                </td>
                <td
                  data-label="Deskripsi"
                  class="text-gray-600"
                >
                  {{ paket.description || '-' }}
                </td>
                <td
                  data-label="Harga"
                  class="whitespace-nowrap text-gray-700"
                >
                  {{ formatHarga(paket.harga) }}
                  <span
                    v-if="paket.satuan"
                    class="text-gray-500"
                  >
                    {{ paket.satuan }}
                  </span>
                </td>
                <td
                  data-label="Status"
                  class="table-data-name"
                >
                  <div class="flex items-center">
                    <ToggleStatus
                      :aktif="paket.status === 'AKTIF'"
                      :disabled="
                        statusDiproses === paket.id
                      "
                      :label="`Status ${paket.name}`"
                      @ubah="ubahStatus(paket, $event)"
                    />
                    {{ labelStatus(paket.status) }}
                  </div>
                </td>
                <td data-label="Aksi">
                  <TombolEdit @click="bukaModal(paket)" />
                </td>
              </tr>
            </template>
          </tbody>
        </table>
      </div>
    </section>

    <BaseModal
      v-model:isOpen="isModalOpen"
      :title="modeEdit ? 'Edit Paket' : 'Tambah Paket'"
    >
      <form
        action=""
        method="post"
        class="flex flex-col gap-4"
        @submit.prevent="handleSubmit"
      >
        <PesanGalat :pesan="errorMessage" />

        <FormField
          id="paket"
          label="Nama Paket:"
          name="paket"
          maxlength="100"
          v-model="formData.name"
        />

        <FormField
          id="label-paket"
          label="Label (tagline kartu):"
          name="label"
          maxlength="50"
          placeholder="Untuk Kafe & Toko"
          v-model="formData.label"
        />

        <FormField
          id="deskripsi"
          label="Deskripsi:"
          tipe="textarea"
          name="deskripsi"
          class="min-h-24"
          v-model="formData.description"
        />

        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            id="harga"
            label="Harga (Rp):"
            tipe="number"
            name="harga"
            min="0"
            step="1000"
            v-model="formData.harga"
          />
          <FormField
            id="satuan"
            label="Satuan:"
            name="satuan"
            maxlength="10"
            placeholder="/ bulan"
            v-model="formData.satuan"
          />
        </div>

        <FormField
          id="ikon"
          label="Ikon:"
          tipe="select"
          name="ikon"
          :opsi="IKON_PAKET"
          v-model="formData.ikon"
        />

        <FormField
          id="fitur"
          label="Fitur (satu baris satu fitur, maks. 8):"
          tipe="textarea"
          name="fitur"
          class="min-h-28"
          placeholder="**1 akun Admin** untuk outlet"
          petunjuk="Apit teks dengan ** agar tebal, contoh **Cetak tanpa batas**."
          v-model="formData.fiturTeks"
        />

        <FormField
          id="catatan"
          label="Catatan:"
          name="catatan"
          placeholder="Kontrak minimal 3 bulan"
          v-model="formData.catatan"
        />

        <label
          class="flex items-center gap-2"
          for="populer"
        >
          <input
            type="checkbox"
            id="populer"
            name="populer"
            class="size-4 cursor-pointer accent-[#2F523E]"
            v-model="formData.populer"
          />
          Tandai sebagai paket populer
        </label>
      </form>

      <template #footer>
        <TombolPrimer
          class="min-w-28"
          :disabled="sedangMenyimpan"
          @click="handleSubmit"
        >
          {{ sedangMenyimpan ? 'Menyimpan...' : 'Simpan' }}
        </TombolPrimer>
      </template>
    </BaseModal>
  </div>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import BaseModal from '@/components/BaseModal.vue'
import SkeletonBox from '@/components/common/SkeletonBox.vue'
import PesanGalat from '@/components/common/PesanGalat.vue'
import ToggleStatus from '@/components/common/ToggleStatus.vue'
import FormField from '@/components/common/Form/FormField.vue'
import TombolEdit from '@/components/common/button/TombolEdit.vue'
import TombolPrimer from '@/components/common/button/TombolPrimer.vue'
import { useFormSubmit } from '@/utils/useFormSubmit.js'
import { useMuatApi } from '@/utils/useMuatApi.js'
import {
  IKON_PAKET,
  createPackage,
  fetchManagePackages,
  formatHarga,
  updatePackage,
} from '@/utils/packagesApi.js'

const MAX_PAKET = 3
const PESAN_PENUH = `Maksimal ${MAX_PAKET} paket tercapai.`

const KOLOM = [
  {
    judul: 'NO',
    label: 'No',
    skeleton: 'h-4 w-6 rounded-full',
  },
  {
    judul: 'NAMA PAKET',
    label: 'Nama Paket',
    skeleton: 'h-4 w-28 rounded-full',
  },
  {
    judul: 'DESKRIPSI',
    label: 'Deskripsi',
    skeleton: 'h-4 w-48 max-w-full rounded-full',
  },
  {
    judul: 'HARGA',
    label: 'Harga',
    skeleton: 'h-4 w-20 rounded-full',
  },
  {
    judul: 'STATUS PAKET',
    label: 'Status',
    skeleton: 'h-6 w-24 rounded-full',
  },
  {
    judul: 'AKSI',
    label: 'Aksi',
    skeleton: 'h-7 w-16 rounded-2xl',
  },
]

const {
  data: pakets,
  loading: isLoading,
  error: loadError,
  muat: muatPaket,
} = useMuatApi(async () => {
  const hasil = await fetchManagePackages()
  return hasil?.data ?? []
}, 'Data paket gagal dimuat.')

const {
  loading: sedangMenyimpan,
  errorMessage,
  submit,
} = useFormSubmit()

const penuh = computed(
  () => pakets.value.length >= MAX_PAKET,
)

const statusError = ref('')
const statusDiproses = ref(null)

const isModalOpen = ref(false)
const selectedPaketId = ref(null)
const modeEdit = computed(
  () => selectedPaketId.value !== null,
)

const formKosong = () => ({
  name: '',
  label: '',
  ikon: IKON_PAKET[0],
  description: '',
  harga: '',
  satuan: '',
  catatan: '',
  fiturTeks: '',
  populer: false,
})

const formData = reactive(formKosong())

function labelStatus(status) {
  return status === 'AKTIF' ? 'Aktif' : 'Non Aktif'
}

function isiForm(paket) {
  Object.assign(formData, formKosong())
  if (!paket) return
  Object.assign(formData, {
    name: paket.name ?? '',
    label: paket.label ?? '',
    ikon: IKON_PAKET.includes(paket.ikon)
      ? paket.ikon
      : IKON_PAKET[0],
    description: paket.description ?? '',
    harga: paket.harga ?? '',
    satuan: paket.satuan ?? '',
    catatan: paket.catatan ?? '',
    fiturTeks: (Array.isArray(paket.fitur)
      ? paket.fitur
      : []
    ).join('\n'),
    populer: Boolean(paket.populer),
  })
}

function bukaModal(paket = null) {
  if (!paket && penuh.value) return
  selectedPaketId.value = paket?.id ?? null
  isiForm(paket)
  errorMessage.value = ''
  isModalOpen.value = true
}

function teksAtauNull(nilai) {
  const teks = String(nilai ?? '').trim()
  return teks === '' ? null : teks
}

function bentukPayload() {
  return {
    name: formData.name.trim(),
    label: teksAtauNull(formData.label),
    ikon: formData.ikon,
    description: formData.description.trim(),
    harga: Number(formData.harga),
    satuan: teksAtauNull(formData.satuan),
    catatan: teksAtauNull(formData.catatan),
    fitur: formData.fiturTeks
      .split('\n')
      .map((baris) => baris.trim())
      .filter(Boolean),
    populer: formData.populer,
  }
}

function cekForm() {
  if (
    formData.name.trim() === '' ||
    formData.description.trim() === ''
  ) {
    return 'Nama dan deskripsi tidak boleh kosong.'
  }

  const harga = Number(formData.harga)
  if (
    formData.harga === '' ||
    !Number.isInteger(harga) ||
    harga < 0
  ) {
    return 'Harga harus berupa bilangan bulat dan tidak boleh kurang dari 0.'
  }

  if (!modeEdit.value && penuh.value) return PESAN_PENUH

  return ''
}

async function handleSubmit() {
  if (sedangMenyimpan.value) return

  const galat = cekForm()
  if (galat) {
    errorMessage.value = galat
    return
  }

  await submit(async () => {
    const payload = bentukPayload()
    if (modeEdit.value) {
      await updatePackage(selectedPaketId.value, payload)
    } else {
      await createPackage(payload)
    }
    isModalOpen.value = false
    await muatPaket()
  })
}

async function ubahStatus(paket, aktif) {
  const statusLama = paket.status
  const statusBaru = aktif ? 'AKTIF' : 'NON_AKTIF'
  paket.status = statusBaru
  statusDiproses.value = paket.id
  statusError.value = ''
  try {
    await updatePackage(paket.id, { status: statusBaru })
  } catch (err) {
    paket.status = statusLama
    statusError.value =
      err?.message || 'Status paket gagal diubah.'
  } finally {
    statusDiproses.value = null
  }
}
</script>

<style scoped>
label {
  font-weight: bolder;
}
th,
td {
  padding: 0.75rem 1rem;
  text-align: left;
  border-bottom: 1px solid #e5e7eb;
}
th {
  font-weight: 600;
  white-space: nowrap;
}
.table-data-number {
  font-weight: bold;
  color: #183b28;
}
.table-data-name {
  color: #2f523e;
  font-weight: bold;
}

@media (max-width: 1023px) {
  thead {
    display: none;
  }
  table,
  tbody,
  tr,
  td {
    display: block;
  }
  tr {
    padding: 0.5rem 0;
    border-bottom: 1px solid #e5e7eb;
  }
  tr:last-child {
    border-bottom: none;
  }
  td {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    padding: 0.4rem 1rem;
    border-bottom: none;
    text-align: right;
  }
  td::before {
    content: attr(data-label);
    flex-shrink: 0;
    font-size: 0.75rem;
    font-weight: 600;
    color: #6b7280;
    text-transform: uppercase;
  }
  td[colspan] {
    display: block;
    text-align: center;
  }
  td[colspan]::before {
    content: none;
  }
}
</style>
