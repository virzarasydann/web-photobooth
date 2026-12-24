import { createRouter, createWebHistory } from 'vue-router'
import LandingLayout from '@/layouts/Landing/LandingLayout.vue'
import Test from '../components/test.vue'
import AuthenticatedRoleLayout from '@/layouts/AuthenticatedRoleLayout.vue'
import RoleView from '../views/SuperAdmin/RoleView.vue'
import ManajemenAkunView from '../views/SuperAdmin/ManajemenAkunView.vue'
import ManajemenMenuView from '../views/SuperAdmin/ManajemenMenuView.vue'

import HistoryLogView from '../views/SuperAdmin/HistoryLogView.vue'
import ManagementPaketView from '../views/SuperAdmin/ManagementPaketView.vue'
import PhotoboothGuest from '@/views/Guest/PhotoboothGuest.vue'
import PhotoboothMember from '@/views/Member/PhotoboothMember.vue'
import EditorView from '@/views/EditorView.vue'
import GaleriView from '@/views/Member/GaleriView.vue'
import { ACCESS } from '@/config/authConfig.js'
import { authGuard } from './authGuard.js'

// meta.guestOnly    → hanya untuk yang belum login (login/register)
// meta.requiresAuth → wajib login, semua role boleh
// meta.roles        → wajib login dan role harus ada di daftar ini
// meta.bantuanPublik → tampilkan tombol Bantuan melayang (App.vue)

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'landing',
      component: LandingLayout,
      meta: { bantuanPublik: true },
    },
    {
      path: '/paket-view',
      name: 'paketview',
      component: () => import('../views/PaketView.vue'),
      meta: { bantuanPublik: true },
    },
    {
      path: '/test',
      name: 'test',
      component: Test,
      meta: { requiresAuth: true },
    },
    {
      path: '/about',
      name: 'about',
      component: () => import('../views/AboutView.vue'),
    },
    {
      path: '/login',
      name: 'login',
      component: () =>
        import('../views/Auth/LoginView.vue'),
      meta: { guestOnly: true },
    },
    {
      path: '/photobooth/guest',
      name: 'photobooth-guest',
      component: PhotoboothGuest,
    },
    {
      path: '/hasil/:token',
      name: 'hasil-foto',
      component: () => import('../views/HasilFotoView.vue'),
    },

    {
      path: '/',
      component: AuthenticatedRoleLayout,
      children: [
        {
          path: 'member',
          name: 'photobooth-member',
          component: PhotoboothMember,
          meta: { requiresAuth: true },
        },
        {
          path: 'editor',
          name: 'editor-view',
          component: EditorView,
          meta: { roles: ACCESS.ADMIN_AREA },
        },
        {
          path: 'editor/preview/:id',
          name: 'editor-template-preview',
          component: () => import('@/views/TemplatePreviewView.vue'),
          meta: { roles: ACCESS.ADMIN_AREA },
        },
        {
          path: 'user',
          name: 'photobooth-user',
          redirect: '/member',
          meta: { requiresAuth: true },
        },
        {
          path: 'admin',
          name: 'photobooth-admin',
          component: PhotoboothMember,
          meta: { roles: ACCESS.ADMIN_AREA },
        },
        {
          path: 'superadmin',
          name: 'photobooth-superadmin',
          component: ManajemenAkunView,
          meta: { roles: ACCESS.SUPER_ADMIN_AREA },
        },
        {
          path: 'role',
          component: RoleView,
          meta: { roles: ACCESS.SUPER_ADMIN_AREA },
        },
        {
          path: 'management-paket',
          name: 'management-paket',
          component: ManagementPaketView,
          meta: { roles: ACCESS.SUPER_ADMIN_AREA },
        },
        {
          path: 'manajemen-akun',
          name: 'manajemen-akun',
          component: ManajemenAkunView,
          meta: { roles: ACCESS.SUPER_ADMIN_AREA },
        },
        {
          path: 'riwayat',
          name: 'riwayat-log-ai',
          component: HistoryLogView,
          meta: { roles: ACCESS.SUPER_ADMIN_AREA },
        },
        {
          path: 'manajemen-menu',
          name: 'manajemen-menu',
          component: ManajemenMenuView,
          meta: { roles: ACCESS.SUPER_ADMIN_AREA },
        },
        {
          // Guest yang membuka galeri diarahkan ke halaman login
          path: 'galeri',
          name: 'galeri-foto',
          component: GaleriView,
          meta: { requiresAuth: true },
        },
      ],
    },
    {
      path: '/register',
      name: 'register',
      component: () =>
        import('../views/Auth/RegisterView.vue'),
      meta: { guestOnly: true },
    },
    {
      path: '/capture',
      name: 'capture',
      component: () => import('../views/CaptureView.vue'),
      meta: { requiresAuth: true },
    },
  ],
})

router.beforeEach(authGuard)

export default router
