<template>
  <div class="md:ml-3">
    <section class="mt-3">
      <div
        class="flex flex-col gap-3 md:flex-row items-center md:justify-between"
      >
        <h1 class="md:text-3xl font-bold text-[#2F523E]">
          Manajemen Role & Hak Akses
        </h1>

        <div
          class="w-full md:w-auto flex justify-center md:justify-end"
        >
          <button
            type="button"
            @click="openAddModal"
            class="bg-[#2F523E] w-40 p-2 rounded-2xl rounded-b-2xl cursor-pointer text-white"
          >
            + Tambah Role
          </button>
        </div>
      </div>

      <!-- <div class="flex justify-between">
      <p>
        Kelola hak akses dan peran User, Admin untuk
        Photobooth
      </p>
    </div> -->

      <div
        data-section="wrapper-card-component"
        class="flex flex-col md:flex-row gap-3 mt-3 items-center md:justify-start"
      >
        <CardComponent
          variant="white"
          title="TOTAL ROLE"
          description="Total role yang ada"
          :number="roles.length"
        >
          <template #icon>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              stroke-width="1.5"
              stroke="currentColor"
              class="size-4"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.501 20.118a7.5 7.5 0 0 1 14.998 0A17.933 17.933 0 0 1 12 21.75c-2.676 0-5.216-.584-7.499-1.632Z"
              />
            </svg>
          </template>
        </CardComponent>

        <CardComponent
          variant="white"
          title="ROLE AKTIF"
          description="Dapat login & sesi photobooth"
          :number="
            roles.filter((object) => {
              return object.status == 'Aktif'
            }).length
          "
        >
          <template #icon>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              stroke-width="1.5"
              stroke="currentColor"
              class="size-4"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.501 20.118a7.5 7.5 0 0 1 14.998 0A17.933 17.933 0 0 1 12 21.75c-2.676 0-5.216-.584-7.499-1.632Z"
              />
            </svg>
          </template>
        </CardComponent>
      </div>

      <div class="mt-10">
        <SearchFilter
          v-model:search="searchQuery"
          v-model:status="statusFilter"
          placeholder="Cari role..."
          status-label="STATUS"
          all-label="Semua status"
          :status-options="statusOptions"
        />
      </div>
    </section>

    <section class="w-full mt-10 min-w-0">
      <div
        v-if="actionError"
        role="alert"
        class="mb-3 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-sm font-semibold text-red-700"
      >
        {{ actionError }}
      </div>
      <div
        class="rounded-2xl overflow-x-auto border border-gray-200 shadow-sm"
      >
        <table class="w-full min-w-150">
          <thead class="bg-white">
            <tr class="text-gray-500">
              <th>NO</th>
              <th>NAMA ROLE</th>
              <th>STATUS ROLE</th>
              <th>AKSI</th>
            </tr>
          </thead>
          <tbody class="bg-white">
            <tr v-if="isLoading">
              <td
                colspan="4"
                class="px-4 py-8 text-center text-gray-500"
              >
                Memuat data role...
              </td>
            </tr>
            <tr v-else-if="loadError">
              <td
                colspan="4"
                class="px-4 py-8 text-center"
              >
                <p class="font-semibold text-red-600">
                  {{ loadError }}
                </p>
                <button
                  type="button"
                  @click="loadRoles"
                  class="mt-2 cursor-pointer rounded-2xl bg-[#2F523E] px-4 py-2 text-white"
                >
                  Muat ulang
                </button>
              </td>
            </tr>
            <template v-else>
              <tr
                v-for="(role, index) in filteredRoles"
                :key="role.id"
              >
                <td class="table-data-number">
                  {{ String(index + 1).padStart(2, '0') }}
                </td>
                <td class="table-data-name">
                  {{ role.name }}
                </td>
                <td class="table-data-name">
                  <div
                    class="wrapper-toggle inline-block w-20"
                  >
                    <input
                      class="cursor-pointer"
                      type="checkbox"
                      :checked="role.status === 'Aktif'"
                      :disabled="busyId === role.id"
                      @change="toggleRoleStatus(role, $event.target.checked)"
                    />
                  </div>
                  {{ role.status }}
                </td>
                <td>
                  <div class="flex items-center gap-2">
                    <button
                      type="button"
                      @click="openEditModal(role)"
                      class="flex max-w-fit cursor-pointer items-center gap-1 rounded-2xl border border-gray-700 bg-white px-2 py-1 text-xs text-black"
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke-width="1.5"
                        stroke="currentColor"
                        class="size-4"
                      >
                        <path
                          stroke-linecap="round"
                          stroke-linejoin="round"
                          d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L6.832 19.82a4.5 4.5 0 0 1-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 0 1 1.13-1.897L16.863 4.487Zm0 0L19.5 7.125"
                        />
                      </svg>

                      <span>Edit</span>
                    </button>
                    <button
                      v-if="!isSystemRole(role.name)"
                      type="button"
                      :disabled="busyId === role.id"
                      @click="handleDeleteRole(role)"
                      class="flex max-w-fit cursor-pointer items-center gap-1 rounded-2xl border border-red-600 bg-white px-2 py-1 text-xs text-red-600 disabled:opacity-50"
                    >
                      <span>Hapus</span>
                    </button>
                  </div>
                </td>
              </tr>
              <tr v-if="filteredRoles.length === 0">
                <td
                  colspan="4"
                  class="px-4 py-8 text-center text-gray-500"
                >
                  Tidak ada data role.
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
        modalMode === 'add' ? 'Tambah Role' : 'Edit Role'
      "
    >
      <form
        action=""
        method="post"
        @submit.prevent="handleSubmit"
      >
        <p
          v-if="modalError"
          class="mb-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700"
        >
          {{ modalError }}
        </p>
        <div
          v-for="f in fields"
          :key="f.inputName"
          class="flex gap-2 flex-col max-w-max md:max-w-none md:w-full"
        >
          <label :for="f.inputName">{{ f.label }}</label>
          <input
            class="border-2 rounded-2xl border-[#2F523E] w-full md:min-h-13 disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed"
            type="text"
            maxlength="20"
            :id="f.inputName"
            :name="f.inputName"
            :disabled="isEditingSystemRole"
            v-model="formData[f.inputName]"
          />
          <p
            v-if="isEditingSystemRole"
            class="text-xs text-amber-700"
          >
            Nama role sistem ({{ PROTECTED_ROLE_NAMES.join(', ') }}) dikunci agar kecocokan hak akses dan token tetap aman.
          </p>
          <p v-if="emptyField.includes(f.inputName)">
            {{ f.label }} tidak boleh kosong.
          </p>
        </div>

        <div class="mt-3 flex flex-col gap-2">
          <label for="role-status">Status Role</label>
          <select
            id="role-status"
            v-model="formData.status"
            class="border-2 rounded-2xl border-[#2F523E] w-full md:min-h-13 bg-white px-3"
          >
            <option value="Aktif">Aktif</option>
            <option value="Tidak Aktif">Tidak Aktif</option>
          </select>
        </div>
      </form>

      <template #footer>
        <input
          class="cursor-pointer bg-[#2F523E] text-white w-28 p-2 rounded-2xl disabled:opacity-50"
          type="button"
          :disabled="isSaving"
          :value="isSaving ? 'Menyimpan...' : 'Simpan'"
          @click="handleSubmit"
        />
      </template>
    </BaseModal>
  </div>
</template>

<script setup>
import '@/assets/role/style.css'
import { ref, reactive, computed, onMounted } from 'vue'
import BaseModal from '@/components/BaseModal.vue'
import CardComponent from '../../components/common/card/CardComponent.vue'
import SearchFilter from '@/components/common/SearchFilter/SearchFilter.vue'
import { ROLE } from '@/config/authConfig.js'
import {
  createRole,
  deleteRole,
  fetchRoles,
  updateRole,
} from '@/utils/rolesApi.js'

const PROTECTED_ROLE_NAMES = [
  ROLE.SUPER_ADMIN,
  ROLE.ADMIN,
  ROLE.USER,
]

const roles = ref([])
const isLoading = ref(true)
const loadError = ref('')
const actionError = ref('')
const modalError = ref('')
const isSaving = ref(false)
const busyId = ref(null)

const isModalOpen = ref(false)
const modalMode = ref('add')
const selectedRoleId = ref(null)
const selectedRoleOriginalName = ref('')
const fields = [{ label: 'Nama Role', inputName: 'role' }]
const emptyField = ref([])
const formData = reactive({
  role: '',
  status: 'Aktif',
})

const searchQuery = ref('')
const statusFilter = ref('Semua status')

const isSystemRole = (name) =>
  PROTECTED_ROLE_NAMES.includes(name)

const isEditingSystemRole = computed(
  () =>
    modalMode.value === 'edit' &&
    isSystemRole(selectedRoleOriginalName.value),
)

const statusOptions = computed(() => [
  ...new Set(roles.value.map((r) => r.status).filter(Boolean)),
])

const filteredRoles = computed(() =>
  roles.value.filter((r) => {
    const matchSearch = String(r.name ?? '')
      .toLowerCase()
      .includes(searchQuery.value.toLowerCase())
    const matchStatus =
      statusFilter.value === 'Semua status' ||
      r.status === statusFilter.value
    return matchSearch && matchStatus
  }),
)

const loadRoles = async () => {
  isLoading.value = true
  loadError.value = ''
  try {
    const data = await fetchRoles()
    roles.value = Array.isArray(data) ? data : []
  } catch (err) {
    roles.value = []
    loadError.value =
      err?.message || 'Gagal memuat data role dari server.'
  } finally {
    isLoading.value = false
  }
}

const openAddModal = () => {
  modalMode.value = 'add'
  selectedRoleId.value = null
  selectedRoleOriginalName.value = ''
  emptyField.value = []
  modalError.value = ''
  formData.role = ''
  formData.status = 'Aktif'
  isModalOpen.value = true
}

const openEditModal = (role) => {
  modalMode.value = 'edit'
  selectedRoleId.value = role.id
  selectedRoleOriginalName.value = role.name
  emptyField.value = []
  modalError.value = ''
  formData.role = role.name
  formData.status = role.status || 'Aktif'
  isModalOpen.value = true
}

const handleSubmit = async () => {
  emptyField.value = []
  modalError.value = ''
  const trimmedName = String(formData.role ?? '').trim()
  if (!trimmedName) {
    emptyField.value.push('role')
    return
  }

  isSaving.value = true
  try {
    if (modalMode.value === 'add') {
      await createRole({
        name: trimmedName,
        status: formData.status,
      })
    } else {
      const payload = { status: formData.status }
      if (!isEditingSystemRole.value) {
        payload.name = trimmedName
      }
      await updateRole(selectedRoleId.value, payload)
    }
    isModalOpen.value = false
    actionError.value = ''
    await loadRoles()
  } catch (err) {
    modalError.value =
      err?.message || 'Gagal menyimpan data role ke server.'
  } finally {
    isSaving.value = false
  }
}

const toggleRoleStatus = async (role, checked) => {
  const nextStatus = checked ? 'Aktif' : 'Tidak Aktif'
  busyId.value = role.id
  actionError.value = ''
  try {
    await updateRole(role.id, { status: nextStatus })
    await loadRoles()
  } catch (err) {
    actionError.value =
      err?.message ||
      `Gagal mengubah status role "${role.name}".`
    await loadRoles()
  } finally {
    busyId.value = null
  }
}

const handleDeleteRole = async (role) => {
  if (isSystemRole(role.name)) {
    actionError.value = `Role sistem "${role.name}" tidak boleh dihapus.`
    return
  }
  busyId.value = role.id
  actionError.value = ''
  try {
    await deleteRole(role.id)
    await loadRoles()
  } catch (err) {
    const rawMessage = err?.message || ''
    actionError.value =
      err?.status === 500 ||
      rawMessage.toLowerCase() === 'internal server error' ||
      !rawMessage
        ? `Role "${role.name}" tidak dapat dihapus. Pastikan tidak ada akun yang masih memakai role ini.`
        : rawMessage
  } finally {
    busyId.value = null
  }
}

onMounted(() => {
  loadRoles()
})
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
}
.table-data-number {
  font-weight: bold;
  color: #183b28;
}
.table-data-name {
  color: #2f523e;
  font-weight: bold;
}
</style>
