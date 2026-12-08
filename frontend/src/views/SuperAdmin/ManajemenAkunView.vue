<template>
  <section class="mt-3 ml-3">
    <h1 class="text-3xl font-bold text-[#2F523E]">Manajemen Akun</h1>
    <div class="flex justify-between">
      <p>
        Kelola data akun pengguna, admin, dan superadmin untuk Photobooth. Setelah role akun diubah (misalnya dinaikkan ke Admin), pengguna perlu login ulang agar hak akses barunya berlaku.
      </p>
    </div>

    <div data-section="wrapper-card-component" class="flex flex-row gap-3">
      <CardComponent
        v-for="card in summaryCards"
        :key="card.title"
        variant="white"
        :title="card.title"
        :description="card.description"
        :number="card.number"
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
  </section>

  <section class="max-w-7xl mx-14">
    <div class="flex justify-end mb-3">
      <button
        type="button"
        @click="openAddModal"
        class="bg-[#DCE7E8] w-32 p-2 mr-3 rounded-t-2xl rounded-b-2xl cursor-pointer font-semibold text-[#183b28] hover:bg-[#c4d4d6] transition"
      >
        Tambah
      </button>
    </div>

    <div
      v-if="actionError"
      role="alert"
      class="mb-3 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-sm font-semibold text-red-700"
    >
      {{ actionError }}
    </div>

    <div class="rounded-tl-lg rounded-tr-lg overflow-auto border border-gray-200 shadow-sm">
      <table class="w-full">
        <thead class="bg-[#DCE7E8]">
          <tr>
            <th>NO</th>
            <th>NAMA AKUN</th>
            <th>EMAIL</th>
            <th>ROLE</th>
            <th>STATUS</th>
            <th>AKSI</th>
          </tr>
        </thead>
        <tbody class="bg-white">
          <tr v-if="isLoading">
            <td colspan="6" class="px-4 py-8 text-center text-gray-500">
              Memuat data akun...
            </td>
          </tr>
          <tr v-else-if="loadError">
            <td colspan="6" class="px-4 py-8 text-center">
              <p class="font-semibold text-red-600">{{ loadError }}</p>
              <button
                type="button"
                @click="loadAll"
                class="mt-2 cursor-pointer rounded-2xl bg-[#2F523E] px-4 py-2 text-white"
              >
                Muat ulang
              </button>
            </td>
          </tr>
          <template v-else>
            <tr v-for="(akun, index) in accounts" :key="akun.id">
              <td class="table-data-number">
                {{ String(index + 1).padStart(2, '0') }}
              </td>
              <td class="table-data-name">
                {{ akun.name }}
              </td>
              <td>
                {{ akun.email }}
              </td>
              <td class="font-semibold text-gray-700">
                {{ getRoleName(akun.idRole) }}
              </td>
              <td>
                <div class="wrapper-toggle inline-block w-20">
                  <input
                    :checked="Boolean(akun.isActive)"
                    :disabled="busyId === akun.id"
                    @change="toggleAccountStatus(akun, $event.target.checked)"
                    class="cursor-pointer"
                    type="checkbox"
                    :aria-label="`Status ${akun.name}`"
                  />
                </div>
                <span
                  :class="akun.isActive ? 'text-green-600' : 'text-red-500'"
                  class="font-bold"
                >
                  {{ akun.isActive ? 'Aktif' : 'Nonaktif' }}
                </span>
              </td>
              <td>
                <div class="flex items-center gap-2">
                  <button
                    type="button"
                    @click="openEditModal(akun)"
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
                    v-if="!isSuperAdminAccount(akun)"
                    type="button"
                    :disabled="busyId === akun.id"
                    @click="handleDeleteAccount(akun)"
                    class="flex max-w-fit cursor-pointer items-center gap-1 rounded-2xl border border-red-600 bg-white px-2 py-1 text-xs text-red-600 disabled:opacity-50"
                  >
                    <span>Hapus</span>
                  </button>
                </div>
              </td>
            </tr>
            <tr v-if="accounts.length === 0">
              <td colspan="6" class="px-4 py-8 text-center text-gray-500">
                Tidak ada data akun.
              </td>
            </tr>
          </template>
        </tbody>
      </table>
    </div>
  </section>

  <BaseModal v-model:isOpen="isModalOpen" :title="modalMode === 'add' ? 'Tambah Akun' : 'Edit Akun'">
    <form action="" method="post" @submit.prevent>
      <div
        v-if="errorMessage"
        class="mb-4 p-3 bg-red-100 text-red-600 border border-red-200 rounded-xl text-sm font-semibold text-center"
      >
        {{ errorMessage }}
      </div>

      <div class="form-group gap-4 w-full mb-4">
        <label for="nama">Nama Akun:</label>
        <input
          class="border-2 rounded-2xl min-h-13 border-[#2F523E] p-2 w-full outline-none focus:border-[#183b28]"
          type="text"
          maxlength="20"
          id="nama"
          v-model="formData.name"
        />
      </div>
      <div class="form-group gap-4 w-full mb-4">
        <label for="email">Email:</label>
        <input
          class="border-2 rounded-2xl min-h-13 border-[#2F523E] p-2 w-full outline-none focus:border-[#183b28]"
          type="email"
          id="email"
          v-model="formData.email"
        />
      </div>
      <div class="form-group gap-4 w-full mb-4">
        <label for="password">Password:</label>
        <input
          class="border-2 rounded-2xl min-h-13 border-[#2F523E] p-2 w-full outline-none focus:border-[#183b28]"
          type="password"
          id="password"
          :placeholder="modalMode === 'add' ? 'Masukkan password...' : 'Kosongkan jika tidak diubah...'"
          v-model="formData.password"
        />
      </div>
      <div class="form-group gap-4 w-full">
        <label for="role">Role:</label>
        <select
          class="border-2 rounded-2xl min-h-13 border-[#2F523E] p-2 w-full bg-white outline-none focus:border-[#183b28] disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed"
          id="role"
          v-model="formData.idRole"
          :disabled="editingSuperAdmin"
        >
          <option
            v-if="editingSuperAdmin"
            :value="formData.idRole"
          >
            {{ getRoleName(formData.idRole) }}
          </option>
          <option v-for="role in assignableRoles" :key="role.id" :value="role.id">
            {{ role.name }}
          </option>
        </select>
        <p class="mt-1 text-xs text-gray-500">
          Pilihan role yang bisa diberikan hanya Admin dan User. Jika role diubah, pengguna perlu login ulang.
        </p>
      </div>
    </form>

    <template #footer>
      <input
        class="cursor-pointer bg-[#2F523E] text-white font-semibold hover:bg-[#183b28] transition w-28 p-2 rounded-2xl disabled:opacity-50"
        type="button"
        :disabled="isSaving"
        :value="isSaving ? 'Menyimpan...' : 'Simpan'"
        @click="handleSubmit"
      />
    </template>
  </BaseModal>
</template>

<script setup>
import '@/assets/role/style.css'
import { computed, ref, reactive, onMounted } from 'vue'
import BaseModal from '@/components/BaseModal.vue'
import CardComponent from '@/components/common/card/CardComponent.vue'
import { ROLE } from '@/config/authConfig.js'
import {
  createUser,
  deleteUser,
  fetchRoles,
  fetchUsers,
  updateUser,
} from '@/utils/rolesApi.js'

const ASSIGNABLE_ROLE_NAMES = [ROLE.ADMIN, ROLE.USER]

const accounts = ref([])
const rolesData = ref([])
const isLoading = ref(true)
const loadError = ref('')
const actionError = ref('')
const isSaving = ref(false)
const busyId = ref(null)

const assignableRoles = computed(() =>
  rolesData.value.filter((role) =>
    ASSIGNABLE_ROLE_NAMES.includes(role.name),
  ),
)

const activeAccountCount = computed(
  () => accounts.value.filter((account) => account.isActive).length,
)
const summaryCards = computed(() => [
  {
    title: 'TOTAL PENGGUNA',
    description: 'Total akun yang terdaftar',
    number: accounts.value.length,
  },
  {
    title: 'AKUN AKTIF',
    description: 'Dapat login & sesi photobooth',
    number: activeAccountCount.value,
  },
])

const isModalOpen = ref(false)
const errorMessage = ref('')
const modalMode = ref('add')
const selectedAccountId = ref(null)
const selectedAccountOriginalRoleId = ref('')
const editingSuperAdmin = ref(false)

const formData = reactive({
  name: '',
  email: '',
  password: '',
  idRole: '',
})

const getRoleName = (idRole) => {
  const role = rolesData.value.find((role) => role.id === idRole)
  return role ? role.name : 'Role tidak ditemukan'
}

const isSuperAdminAccount = (akun) =>
  getRoleName(akun.idRole) === ROLE.SUPER_ADMIN

const loadAll = async () => {
  isLoading.value = true
  loadError.value = ''
  try {
    const [usersRes, rolesRes] = await Promise.all([
      fetchUsers(),
      fetchRoles(),
    ])
    accounts.value = Array.isArray(usersRes) ? usersRes : []
    rolesData.value = Array.isArray(rolesRes) ? rolesRes : []
  } catch (err) {
    accounts.value = []
    loadError.value =
      err?.message || 'Gagal memuat data akun dan role dari server.'
  } finally {
    isLoading.value = false
  }
}

const openAddModal = () => {
  modalMode.value = 'add'
  selectedAccountId.value = null
  selectedAccountOriginalRoleId.value = ''
  editingSuperAdmin.value = false
  errorMessage.value = ''
  formData.name = ''
  formData.email = ''
  formData.password = ''
  const defaultUserRole = assignableRoles.value.find(
    (r) => r.name === ROLE.USER,
  )
  formData.idRole =
    defaultUserRole?.id || assignableRoles.value[0]?.id || ''
  isModalOpen.value = true
}

const openEditModal = (akun) => {
  modalMode.value = 'edit'
  selectedAccountId.value = akun.id
  selectedAccountOriginalRoleId.value = akun.idRole || ''
  editingSuperAdmin.value = isSuperAdminAccount(akun)
  errorMessage.value = ''
  formData.name = akun.name || ''
  formData.email = akun.email || ''
  formData.password = ''
  formData.idRole = akun.idRole || ''
  isModalOpen.value = true
}

const handleSubmit = async () => {
  const name = formData.name.trim()
  const email = formData.email.trim()
  const password = formData.password

  if (!name || !email) {
    errorMessage.value = 'Nama dan Email tidak boleh kosong.'
    return
  }
  if (name.length > 20) {
    errorMessage.value = 'Nama akun maksimal 20 karakter.'
    return
  }
  if (modalMode.value === 'add' && password.length < 6) {
    errorMessage.value =
      'Password awal wajib diisi minimal 6 karakter saat menambah akun.'
    return
  }
  if (
    modalMode.value === 'edit' &&
    password.length > 0 &&
    password.length < 6
  ) {
    errorMessage.value = 'Password baru minimal 6 karakter.'
    return
  }

  errorMessage.value = ''
  isSaving.value = true

  try {
    if (modalMode.value === 'add') {
      const payload = {
        name,
        email,
        password,
        isActive: true,
      }
      if (formData.idRole) {
        payload.idRole = formData.idRole
      }
      await createUser(payload)
    } else if (modalMode.value === 'edit') {
      const payload = { name, email }
      if (password) {
        payload.password = password
      }
      if (
        !editingSuperAdmin.value &&
        formData.idRole &&
        formData.idRole !== selectedAccountOriginalRoleId.value
      ) {
        payload.idRole = formData.idRole
      }
      await updateUser(selectedAccountId.value, payload)
    }

    isModalOpen.value = false
    actionError.value = ''
    await loadAll()
  } catch (err) {
    errorMessage.value =
      err?.message || 'Gagal menyimpan data akun ke server.'
  } finally {
    isSaving.value = false
  }
}

const toggleAccountStatus = async (akun, isActive) => {
  busyId.value = akun.id
  actionError.value = ''
  try {
    await updateUser(akun.id, { isActive })
    await loadAll()
  } catch (err) {
    actionError.value =
      err?.message || `Gagal mengubah status akun "${akun.name}".`
    await loadAll()
  } finally {
    busyId.value = null
  }
}

const handleDeleteAccount = async (akun) => {
  busyId.value = akun.id
  actionError.value = ''
  try {
    await deleteUser(akun.id)
    await loadAll()
  } catch (err) {
    actionError.value =
      err?.message || `Gagal menghapus akun "${akun.name}".`
  } finally {
    busyId.value = null
  }
}

onMounted(() => {
  loadAll()
})
</script>

<style scoped>
.form-group {
  display: flex;
  flex-direction: column;
}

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
