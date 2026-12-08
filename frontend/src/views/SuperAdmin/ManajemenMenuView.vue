<template>
  <div class="md:ml-3">
    <section class="mt-3">
      <div
        class="flex flex-col gap-3 md:flex-row items-center md:justify-between"
      >
        <div>
          <h1 class="md:text-3xl font-bold text-[#2F523E]">
            Manajemen Menu
          </h1>
          <p class="mt-1 text-sm text-gray-600">
            Mengubah menu hanya mengubah yang tampil di sidebar; akses halaman dan API tetap diatur oleh role.
          </p>
        </div>

        <div
          class="w-full md:w-auto flex justify-center md:justify-end"
        >
          <button
            type="button"
            @click="openAddModal"
            class="bg-[#2F523E] w-40 p-2 rounded-2xl rounded-b-2xl cursor-pointer text-white"
          >
            + Tambah Menu
          </button>
        </div>
      </div>

      <div
        data-section="wrapper-card-component"
        class="flex flex-col md:flex-row gap-3 mt-3 items-center md:justify-start"
      >
        <CardComponent
          variant="white"
          title="TOTAL MENU"
          description="Total menu yang terdaftar"
          :number="menus.length"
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
                d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5"
              />
            </svg>
          </template>
        </CardComponent>

        <CardComponent
          variant="white"
          title="MENU AKTIF"
          description="Tampil di sidebar role terkait"
          :number="activeMenuCount"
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
                d="m4.5 12.75 6 6 9-13.5"
              />
            </svg>
          </template>
        </CardComponent>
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
        <table class="w-full min-w-180">
          <thead class="bg-white">
            <tr class="text-gray-500">
              <th>NO</th>
              <th>LABEL</th>
              <th>PATH</th>
              <th>SECTION</th>
              <th>URUTAN</th>
              <th>STATUS</th>
              <th>ROLE</th>
              <th>AKSI</th>
            </tr>
          </thead>
          <tbody class="bg-white">
            <tr v-if="isLoading">
              <td
                colspan="8"
                class="px-4 py-8 text-center text-gray-500"
              >
                Memuat data menu...
              </td>
            </tr>
            <tr v-else-if="loadError">
              <td
                colspan="8"
                class="px-4 py-8 text-center"
              >
                <p class="font-semibold text-red-600">
                  {{ loadError }}
                </p>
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
              <tr
                v-for="(menu, index) in menus"
                :key="menu.id"
              >
                <td class="table-data-number">
                  {{ String(index + 1).padStart(2, '0') }}
                </td>
                <td class="table-data-name">
                  <div>{{ menu.label }}</div>
                  <div class="text-xs font-normal text-gray-500">
                    {{ menu.code }}
                    <span v-if="menu.badgeText">
                      ({{ menu.badgeText }})
                    </span>
                  </div>
                </td>
                <td class="font-mono text-xs text-gray-700">
                  {{ menu.path }}
                </td>
                <td class="text-sm text-gray-700">
                  {{ getSectionLabel(menu.section) }}
                </td>
                <td class="text-sm font-semibold text-gray-700">
                  {{ menu.sortOrder }}
                </td>
                <td>
                  <div
                    class="wrapper-toggle inline-block w-20"
                  >
                    <input
                      class="cursor-pointer"
                      type="checkbox"
                      :checked="Boolean(menu.isActive)"
                      :disabled="busyId === menu.id"
                      :aria-label="`Status ${menu.label}`"
                      @change="
                        toggleMenuStatus(
                          menu,
                          $event.target.checked,
                        )
                      "
                    />
                  </div>
                  <span
                    :class="
                      menu.isActive
                        ? 'text-green-600'
                        : 'text-red-500'
                    "
                    class="font-bold text-sm"
                  >
                    {{ menu.isActive ? 'Aktif' : 'Nonaktif' }}
                  </span>
                </td>
                <td class="text-xs font-semibold text-gray-700">
                  {{ formatRoleNames(menu.roleIds) }}
                </td>
                <td>
                  <div class="flex items-center gap-2">
                    <button
                      type="button"
                      @click="openEditModal(menu)"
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
                      type="button"
                      :disabled="busyId === menu.id"
                      @click="openDeleteModal(menu)"
                      class="flex max-w-fit cursor-pointer items-center gap-1 rounded-2xl border border-red-600 bg-white px-2 py-1 text-xs text-red-600 disabled:opacity-50"
                    >
                      <span>Hapus</span>
                    </button>
                  </div>
                </td>
              </tr>
              <tr v-if="menus.length === 0">
                <td
                  colspan="8"
                  class="px-4 py-8 text-center text-gray-500"
                >
                  Belum ada data menu.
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
        modalMode === 'add' ? 'Tambah Menu' : 'Edit Menu'
      "
    >
      <form
        action=""
        method="post"
        class="flex flex-col gap-3"
        @submit.prevent="handleSubmit"
      >
        <p
          v-if="modalError"
          role="alert"
          class="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700"
        >
          {{ modalError }}
        </p>

        <div class="flex flex-col gap-1.5">
          <label for="menu-label">Label Menu</label>
          <input
            id="menu-label"
            type="text"
            maxlength="50"
            v-model="formData.label"
            class="border-2 rounded-2xl border-[#2F523E] w-full min-h-11 px-3"
          />
        </div>

        <div class="flex flex-col gap-1.5">
          <label for="menu-code">Kode Menu</label>
          <input
            id="menu-code"
            type="text"
            maxlength="50"
            :disabled="modalMode === 'edit'"
            v-model="formData.code"
            placeholder="contoh: booth_kamera"
            class="border-2 rounded-2xl border-[#2F523E] w-full min-h-11 px-3 disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed"
          />
          <p class="text-xs text-gray-500">
            {{
              modalMode === 'edit'
                ? 'Kode menu dikunci setelah dibuat karena menjadi identitas tetap menu.'
                : 'Gunakan huruf kecil, angka, dan garis bawah (maksimal 50 karakter).'
            }}
          </p>
        </div>

        <div class="flex flex-col gap-1.5">
          <label for="menu-path">Path Route</label>
          <select
            id="menu-path"
            v-model="formData.path"
            class="border-2 rounded-2xl border-[#2F523E] w-full min-h-11 bg-white px-3"
          >
            <option
              v-for="opt in selectablePaths"
              :key="opt"
              :value="opt"
            >
              {{ opt }}
            </option>
          </select>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div class="flex flex-col gap-1.5">
            <label for="menu-icon">Ikon</label>
            <select
              id="menu-icon"
              v-model="formData.icon"
              class="border-2 rounded-2xl border-[#2F523E] w-full min-h-11 bg-white px-3"
            >
              <option
                v-for="iconOpt in MENU_ICON_OPTIONS"
                :key="iconOpt.value"
                :value="iconOpt.value"
              >
                {{ iconOpt.label }}
              </option>
            </select>
          </div>

          <div class="flex flex-col gap-1.5">
            <label for="menu-section">Section</label>
            <select
              id="menu-section"
              v-model="formData.section"
              class="border-2 rounded-2xl border-[#2F523E] w-full min-h-11 bg-white px-3"
            >
              <option
                v-for="sec in MENU_SECTION_META"
                :key="sec.key"
                :value="sec.key"
              >
                {{ sec.label }} ({{ sec.key }})
              </option>
            </select>
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div class="flex flex-col gap-1.5">
            <label for="menu-sort">Urutan</label>
            <input
              id="menu-sort"
              type="number"
              step="1"
              v-model.number="formData.sortOrder"
              class="border-2 rounded-2xl border-[#2F523E] w-full min-h-11 px-3"
            />
          </div>

          <div class="flex flex-col gap-1.5">
            <label for="menu-badge-text">Badge (Opsional)</label>
            <input
              id="menu-badge-text"
              type="text"
              maxlength="20"
              v-model="formData.badgeText"
              placeholder="Live / VIP"
              class="border-2 rounded-2xl border-[#2F523E] w-full min-h-11 px-3"
            />
          </div>

          <div class="flex flex-col gap-1.5">
            <label for="menu-badge-variant">Varian Badge</label>
            <select
              id="menu-badge-variant"
              v-model="formData.badgeVariant"
              class="border-2 rounded-2xl border-[#2F523E] w-full min-h-11 bg-white px-3"
            >
              <option value="">Bawaan</option>
              <option value="live">live</option>
              <option value="vip">vip</option>
            </select>
          </div>
        </div>

        <div class="flex items-center gap-2 pt-1">
          <input
            id="menu-active"
            type="checkbox"
            v-model="formData.isActive"
            class="cursor-pointer"
          />
          <label for="menu-active" class="cursor-pointer">
            Menu Aktif (tampil di sidebar)
          </label>
        </div>

        <div class="flex flex-col gap-1.5 pt-1">
          <span class="font-bold">Role yang Melihat Menu Ini</span>
          <div
            v-if="rolesData.length === 0"
            class="text-xs text-gray-500"
          >
            Daftar role belum tersedia.
          </div>
          <div v-else class="flex flex-wrap gap-3">
            <label
              v-for="role in rolesData"
              :key="role.id"
              class="inline-flex items-center gap-1.5 text-sm font-normal cursor-pointer"
            >
              <input
                type="checkbox"
                :value="role.id"
                v-model="formData.roleIds"
                class="cursor-pointer"
              />
              <span>{{ role.name }}</span>
            </label>
          </div>
          <p class="text-xs text-gray-500">
            Mengubah pilihan role di sini hanya memengaruhi tampilan menu di sidebar setelah dimuat ulang, bukan hak akses route atau API.
          </p>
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

    <BaseModal
      v-model:isOpen="isDeleteModalOpen"
      title="Hapus Menu"
    >
      <p class="text-sm text-gray-700">
        Yakin ingin menghapus menu
        <strong>{{ menuToDelete?.label }}</strong>? Semua
        pemetaan role untuk menu ini juga akan ikut terhapus.
      </p>
      <p
        v-if="deleteError"
        role="alert"
        class="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700"
      >
        {{ deleteError }}
      </p>
      <template #footer>
        <div class="flex items-center gap-2">
          <button
            type="button"
            :disabled="isDeleting"
            @click="isDeleteModalOpen = false"
            class="cursor-pointer rounded-2xl border border-gray-400 bg-white px-4 py-2 text-sm text-gray-700 disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="button"
            :disabled="isDeleting"
            @click="confirmDeleteMenu"
            class="cursor-pointer rounded-2xl bg-red-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            {{ isDeleting ? 'Menghapus...' : 'Hapus Menu' }}
          </button>
        </div>
      </template>
    </BaseModal>
  </div>
</template>

<script setup>
import '@/assets/role/style.css'
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import BaseModal from '@/components/BaseModal.vue'
import CardComponent from '@/components/common/card/CardComponent.vue'
import { MENU_SECTION_META } from '@/config/menus.js'
import {
  createMenu,
  deleteMenu,
  fetchMenus,
  setMenuRoles,
  updateMenu,
} from '@/utils/menusApi.js'
import { fetchRoles } from '@/utils/rolesApi.js'

const router = useRouter()

const MENU_ICON_OPTIONS = [
  { value: 'camera', label: 'Kamera (camera)' },
  { value: 'galeri', label: 'Galeri (galeri)' },
  { value: 'paket', label: 'Paket (paket)' },
  { value: 'editor', label: 'Editor (editor)' },
  { value: 'akun', label: 'Akun (akun)' },
  { value: 'role', label: 'Role (role)' },
  { value: 'riwayat', label: 'Riwayat (riwayat)' },
  { value: 'menu', label: 'Menu (menu)' },
]

const menus = ref([])
const rolesData = ref([])
const isLoading = ref(true)
const loadError = ref('')
const actionError = ref('')
const busyId = ref(null)

const isModalOpen = ref(false)
const modalMode = ref('add')
const selectedMenuId = ref(null)
const modalError = ref('')
const isSaving = ref(false)

const isDeleteModalOpen = ref(false)
const menuToDelete = ref(null)
const deleteError = ref('')
const isDeleting = ref(false)

const formData = reactive({
  code: '',
  label: '',
  path: '/member',
  icon: 'menu',
  section: 'utama',
  sortOrder: 0,
  badgeText: '',
  badgeVariant: '',
  isActive: true,
  roleIds: [],
})

const activeMenuCount = computed(
  () => menus.value.filter((menu) => menu.isActive).length,
)

const routerPaths = computed(() => {
  const paths = router
    .getRoutes()
    .filter((record) => {
      if (
        typeof record.path !== 'string' ||
        !record.path.startsWith('/')
      ) {
        return false
      }
      if (
        record.path.includes(':') ||
        record.path.includes('*')
      ) {
        return false
      }
      if (record.meta?.guestOnly) return false
      if (
        Array.isArray(record.children) &&
        record.children.length > 0
      ) {
        return false
      }
      return true
    })
    .map((record) => record.path)

  return [...new Set(paths)].sort((a, b) =>
    a.localeCompare(b),
  )
})

const selectablePaths = computed(() => {
  if (
    formData.path &&
    !routerPaths.value.includes(formData.path)
  ) {
    return [formData.path, ...routerPaths.value]
  }
  return routerPaths.value
})

const getSectionLabel = (sectionKey) => {
  const found = MENU_SECTION_META.find(
    (s) => s.key === sectionKey,
  )
  return found ? found.label : sectionKey
}

const formatRoleNames = (roleIds) => {
  if (!Array.isArray(roleIds) || roleIds.length === 0) {
    return 'Belum ada role'
  }
  const names = roleIds.map((id) => {
    const role = rolesData.value.find((r) => r.id === id)
    return role ? role.name : id
  })
  return names.join(', ')
}

const notifySidebarMenusUpdated = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('menus-updated'))
  }
}

const loadAll = async () => {
  isLoading.value = true
  loadError.value = ''
  try {
    const [menusRes, rolesRes] = await Promise.all([
      fetchMenus(),
      fetchRoles(),
    ])
    menus.value = Array.isArray(menusRes) ? menusRes : []
    rolesData.value = Array.isArray(rolesRes)
      ? rolesRes
      : []
  } catch (err) {
    menus.value = []
    loadError.value =
      err?.message ||
      'Gagal memuat data menu dan role dari server.'
  } finally {
    isLoading.value = false
  }
}

const openAddModal = () => {
  modalMode.value = 'add'
  selectedMenuId.value = null
  modalError.value = ''
  formData.code = ''
  formData.label = ''
  formData.path = routerPaths.value.includes('/member')
    ? '/member'
    : routerPaths.value[0] || '/'
  formData.icon = 'menu'
  formData.section = 'utama'
  formData.sortOrder = (menus.value.length + 1) * 10
  formData.badgeText = ''
  formData.badgeVariant = ''
  formData.isActive = true
  formData.roleIds = []
  isModalOpen.value = true
}

const openEditModal = (menu) => {
  modalMode.value = 'edit'
  selectedMenuId.value = menu.id
  modalError.value = ''
  formData.code = menu.code || ''
  formData.label = menu.label || ''
  formData.path =
    menu.path ||
    (routerPaths.value.includes('/member')
      ? '/member'
      : routerPaths.value[0] || '/')
  formData.icon = menu.icon || 'menu'
  formData.section = menu.section || 'utama'
  formData.sortOrder = Number(menu.sortOrder ?? 0)
  formData.badgeText = menu.badgeText || ''
  formData.badgeVariant = menu.badgeVariant || ''
  formData.isActive = Boolean(menu.isActive)
  formData.roleIds = Array.isArray(menu.roleIds)
    ? [...menu.roleIds]
    : []
  isModalOpen.value = true
}

const handleSubmit = async () => {
  if (isSaving.value) return
  modalError.value = ''
  const label = String(formData.label ?? '').trim()
  const code = String(formData.code ?? '').trim()
  const badgeText = String(formData.badgeText ?? '').trim()
  const badgeVariant = String(
    formData.badgeVariant ?? '',
  ).trim()

  if (!label) {
    modalError.value = 'Label menu tidak boleh kosong.'
    return
  }
  if (label.length > 50) {
    modalError.value = 'Label menu maksimal 50 karakter.'
    return
  }
  if (modalMode.value === 'add') {
    if (!code) {
      modalError.value = 'Kode menu tidak boleh kosong.'
      return
    }
    if (!/^[a-z0-9_]+$/.test(code)) {
      modalError.value =
        'Kode menu hanya boleh berisi huruf kecil, angka, dan garis bawah.'
      return
    }
  }
  if (!Number.isInteger(Number(formData.sortOrder))) {
    modalError.value = 'Urutan menu harus berupa angka bulat.'
    return
  }

  const basePayload = {
    label,
    path: formData.path,
    icon: formData.icon,
    section: formData.section,
    sortOrder: Number(formData.sortOrder),
    badgeText: badgeText || null,
    badgeVariant: badgeText ? badgeVariant || null : null,
    isActive: Boolean(formData.isActive),
  }

  isSaving.value = true
  let savedMenu
  try {
    if (modalMode.value === 'add') {
      savedMenu = await createMenu({
        code,
        ...basePayload,
      })
    } else {
      savedMenu = await updateMenu(
        selectedMenuId.value,
        basePayload,
      )
    }
  } catch (err) {
    modalError.value =
      err?.message || 'Gagal menyimpan data menu ke server.'
    isSaving.value = false
    return
  }

  // Panggilan kedua: simpan pemetaan role secara terpisah sesuai kontrak.
  // Jika gagal, tampilkan error secara jujur dan jangan tutup modal.
  try {
    await setMenuRoles(savedMenu.id, [...formData.roleIds])
    isModalOpen.value = false
    actionError.value = ''
    await loadAll()
    notifySidebarMenusUpdated()
  } catch (err) {
    modalMode.value = 'edit'
    selectedMenuId.value = savedMenu.id
    modalError.value = `Data menu berhasil disimpan, tetapi pemetaan role gagal disimpan: ${err?.message || 'Terjadi kesalahan pada server.'} Periksa pilihan role lalu klik Simpan lagi.`
    await loadAll()
    notifySidebarMenusUpdated()
  } finally {
    isSaving.value = false
  }
}

const toggleMenuStatus = async (menu, isActive) => {
  busyId.value = menu.id
  actionError.value = ''
  try {
    await updateMenu(menu.id, { isActive })
    await loadAll()
    notifySidebarMenusUpdated()
  } catch (err) {
    actionError.value =
      err?.message ||
      `Gagal mengubah status menu "${menu.label}".`
    await loadAll()
  } finally {
    busyId.value = null
  }
}

const openDeleteModal = (menu) => {
  menuToDelete.value = menu
  deleteError.value = ''
  isDeleteModalOpen.value = true
}

const confirmDeleteMenu = async () => {
  if (!menuToDelete.value) return
  isDeleting.value = true
  deleteError.value = ''
  try {
    await deleteMenu(menuToDelete.value.id)
    isDeleteModalOpen.value = false
    menuToDelete.value = null
    actionError.value = ''
    await loadAll()
    notifySidebarMenusUpdated()
  } catch (err) {
    deleteError.value =
      err?.message ||
      `Gagal menghapus menu "${menuToDelete.value.label}".`
  } finally {
    isDeleting.value = false
  }
}

onMounted(() => {
  loadAll()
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
