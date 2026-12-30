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
          <button
            type="button"
            @click="openAddModal"
            :disabled="
              isLoading ||
              Boolean(loadError) ||
              pakets.length >= MAX_PAKET
            "
            class="bg-[#2F523E] w-full md:w-40 p-2 rounded-2xl rounded-b-2xl cursor-pointer text-white disabled:opacity-50 disabled:cursor-not-allowed"
          >
            + Tambah Paket
          </button>
          <p
            v-if="pakets.length >= MAX_PAKET"
            class="text-center text-sm font-semibold text-gray-500 md:text-right"
          >
            Maksimal 3 paket tercapai.
          </p>
        </div>
      </div>

      <p class="mt-2 text-gray-600">
        Kelola paket sewa photobooth untuk mitra bisnis.
        Paket berstatus Aktif tampil di halaman Paket.
      </p>
    </section>

    <p
      v-if="statusError"
      role="alert"
      class="mt-6 rounded-xl border border-red-200 bg-red-100 p-3 text-center text-sm font-semibold text-red-600"
    >
      {{ statusError }}
    </p>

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
              <th>NO</th>
              <th>NAMA PAKET</th>
              <th>DESKRIPSI</th>
              <th>HARGA</th>
              <th>STATUS PAKET</th>
              <th>AKSI</th>
            </tr>
          </thead>
          <tbody class="bg-white">
            <template v-if="isLoading">
              <tr
                v-for="n in 3"
                :key="n"
                aria-hidden="true"
              >
                <td data-label="No">
                  <SkeletonBox
                    class="h-4 w-6 rounded-full"
                  />
                </td>
                <td data-label="Nama Paket">
                  <SkeletonBox
                    class="h-4 w-28 rounded-full"
                  />
                </td>
                <td data-label="Deskripsi">
                  <SkeletonBox
                    class="h-4 w-48 max-w-full rounded-full"
                  />
                </td>
                <td data-label="Harga">
                  <SkeletonBox
                    class="h-4 w-20 rounded-full"
                  />
                </td>
                <td data-label="Status">
                  <SkeletonBox
                    class="h-6 w-24 rounded-full"
                  />
                </td>
                <td data-label="Aksi">
                  <SkeletonBox
                    class="h-7 w-16 rounded-2xl"
                  />
                </td>
              </tr>
            </template>

            <tr v-else-if="loadError" role="alert">
              <td
                colspan="6"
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
                colspan="6"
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
                    <div
                      class="wrapper-toggle inline-block w-20"
                    >
                      <input
                        class="cursor-pointer disabled:cursor-wait"
                        type="checkbox"
                        :checked="paket.status === 'AKTIF'"
                        :disabled="
                          statusDiproses === paket.id
                        "
                        :aria-label="`Status ${paket.name}`"
                        @change="
                          ubahStatus(
                            paket,
                            $event.target.checked,
                          )
                        "
                      />
                    </div>
                    {{ labelStatus(paket.status) }}
                  </div>
                </td>
                <td data-label="Aksi">
                  <button
                    type="button"
                    @click="openEditModal(paket)"
                    class="flex max-w-fit cursor-pointer items-center gap-1 rounded-2xl border border-gray-700 bg-white px-2 py-1 text-xs text-black"
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke-width="1.5"
                      stroke="currentColor"
                      class="size-4"
                      aria-hidden="true"
                    >
                      <path
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L6.832 19.82a4.5 4.5 0 0 1-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 0 1 1.13-1.897L16.863 4.487Zm0 0L19.5 7.125"
                      />
                    </svg>

                    <span class="">Edit</span>
                  </button>
                </td>
              </tr>
            </template>
          </tbody>
        </table>
      </div>
    </section>

    <BaseModal
      v-model:isOpen="isModalOpen"
      :title="
        modalMode === 'add' ? 'Tambah Paket' : 'Edit Paket'
      "
    >
      <form
        action=""
        method="post"
        @submit.prevent="handleSubmit"
      >
        <div
          v-if="errorMessage"
          role="alert"
          class="mb-4 p-3 bg-red-100 text-red-600 border border-red-200 rounded-xl text-sm font-semibold text-center"
        >
          {{ errorMessage }}
        </div>

        <div class="flex flex-col gap-2 w-full mb-4">
          <label for="paket">Nama Paket:</label>
          <input
            class="border-2 rounded-2xl border-[#2F523E] w-full p-2 outline-none focus:border-[#183b28]"
            type="text"
            id="paket"
            name="paket"
            maxlength="100"
            v-model="formData.name"
          />
        </div>

        <div class="flex flex-col gap-2 w-full mb-4">
          <label for="label-paket">
            Label (tagline kartu):
          </label>
          <input
            class="border-2 rounded-2xl border-[#2F523E] w-full p-2 outline-none focus:border-[#183b28]"
            type="text"
            id="label-paket"
            name="label"
            maxlength="50"
            placeholder="Untuk Kafe & Toko"
            v-model="formData.label"
          />
        </div>

        <div class="flex flex-col gap-2 w-full mb-4">
          <label for="deskripsi">Deskripsi:</label>
          <textarea
            class="border-2 rounded-2xl border-[#2F523E] w-full p-2 min-h-24 outline-none focus:border-[#183b28]"
            id="deskripsi"
            name="deskripsi"
            v-model="formData.description"
          ></textarea>
        </div>

        <div
          class="mb-4 grid w-full grid-cols-1 gap-4 sm:grid-cols-2"
        >
          <div class="flex flex-col gap-2">
            <label for="harga">Harga (Rp):</label>
            <input
              class="border-2 rounded-2xl border-[#2F523E] w-full p-2 outline-none focus:border-[#183b28]"
              type="number"
              id="harga"
              name="harga"
              min="0"
              step="1000"
              v-model.number="formData.harga"
            />
          </div>
          <div class="flex flex-col gap-2">
            <label for="satuan">Satuan:</label>
            <input
              class="border-2 rounded-2xl border-[#2F523E] w-full p-2 outline-none focus:border-[#183b28]"
              type="text"
              id="satuan"
              name="satuan"
              maxlength="10"
              placeholder="/ bulan"
              v-model="formData.satuan"
            />
          </div>
        </div>

        <div class="flex flex-col gap-2 w-full mb-4">
          <label for="ikon">Ikon:</label>
          <select
            class="border-2 rounded-2xl border-[#2F523E] w-full p-2 outline-none focus:border-[#183b28]"
            id="ikon"
            name="ikon"
            v-model="formData.ikon"
          >
            <option
              v-for="ikon in IKON_PAKET"
              :key="ikon"
              :value="ikon"
            >
              {{ ikon }}
            </option>
          </select>
        </div>

        <div class="flex flex-col gap-2 w-full mb-4">
          <label for="fitur">
            Fitur (satu baris satu fitur, maks. 8):
          </label>
          <textarea
            class="border-2 rounded-2xl border-[#2F523E] w-full p-2 min-h-28 outline-none focus:border-[#183b28]"
            id="fitur"
            name="fitur"
            placeholder="**1 akun Admin** untuk outlet"
            v-model="formData.fiturTeks"
          ></textarea>
          <p class="text-xs text-gray-500">
            Apit teks dengan ** agar tebal, contoh **Cetak
            tanpa batas**.
          </p>
        </div>

        <div class="flex flex-col gap-2 w-full mb-4">
          <label for="catatan">Catatan:</label>
          <input
            class="border-2 rounded-2xl border-[#2F523E] w-full p-2 outline-none focus:border-[#183b28]"
            type="text"
            id="catatan"
            name="catatan"
            placeholder="Kontrak minimal 3 bulan"
            v-model="formData.catatan"
          />
        </div>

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
        <button
          class="cursor-pointer bg-[#2F523E] text-white min-w-28 p-2 rounded-2xl disabled:cursor-not-allowed disabled:opacity-50"
          type="button"
          :disabled="sedangMenyimpan"
          @click="handleSubmit"
        >
          {{ sedangMenyimpan ? 'Menyimpan...' : 'Simpan' }}
        </button>
      </template>
    </BaseModal>
  </div>
</template>

<script setup>
import '@/assets/role/style.css'
import { ref, reactive, onMounted } from 'vue'
import SkeletonBox from '@/components/common/SkeletonBox.vue'
import BaseModal from '@/components/BaseModal.vue'
import {
  IKON_PAKET,
  createPackage,
  fetchManagePackages,
  formatHarga,
  updatePackage,
} from '@/utils/packagesApi.js'

const MAX_PAKET = 3

const pakets = ref([])
const isLoading = ref(false)
const loadError = ref('')
const statusError = ref('')
const statusDiproses = ref(null)

const isModalOpen = ref(false)
const modalMode = ref('add')
const selectedPaketId = ref(null)
const errorMessage = ref('')
const sedangMenyimpan = ref(false)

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

async function muatPaket() {
  isLoading.value = true
  loadError.value = ''
  try {
    const hasil = await fetchManagePackages()
    pakets.value = hasil?.data ?? []
  } catch (err) {
    loadError.value =
      err?.message || 'Data paket gagal dimuat.'
  } finally {
    isLoading.value = false
  }
}

onMounted(muatPaket)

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

const openAddModal = () => {
  if (pakets.value.length >= MAX_PAKET) {
    errorMessage.value = 'Maksimal 3 paket tercapai.'
    return
  }
  modalMode.value = 'add'
  selectedPaketId.value = null
  isiForm(null)
  errorMessage.value = ''
  isModalOpen.value = true
}

const openEditModal = (paket) => {
  modalMode.value = 'edit'
  selectedPaketId.value = paket.id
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

async function handleSubmit() {
  if (sedangMenyimpan.value) return

  if (
    formData.name.trim() === '' ||
    formData.description.trim() === ''
  ) {
    errorMessage.value =
      'Nama dan deskripsi tidak boleh kosong.'
    return
  }

  const harga = Number(formData.harga)
  if (
    formData.harga === '' ||
    !Number.isInteger(harga) ||
    harga < 0
  ) {
    errorMessage.value =
      'Harga harus berupa bilangan bulat dan tidak boleh kurang dari 0.'
    return
  }

  if (
    modalMode.value === 'add' &&
    pakets.value.length >= MAX_PAKET
  ) {
    errorMessage.value = 'Maksimal 3 paket tercapai.'
    return
  }

  sedangMenyimpan.value = true
  errorMessage.value = ''
  try {
    const payload = bentukPayload()
    if (modalMode.value === 'add') {
      await createPackage(payload)
    } else {
      await updatePackage(selectedPaketId.value, payload)
    }
    isModalOpen.value = false
    await muatPaket()
  } catch (err) {
    errorMessage.value =
      err?.message || 'Paket gagal disimpan.'
  } finally {
    sedangMenyimpan.value = false
  }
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
