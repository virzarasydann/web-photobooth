import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  ValidationPipe,
} from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { ROLE } from '../auth/constants/roles.constant.js';
import type { AuthUser } from '../auth/strategies/jwt.strategy.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { CreateMenuDto } from './dto/create-menu.dto.js';
import { SetMenuRolesDto } from './dto/set-menu-roles.dto.js';
import { UpdateMenuDto } from './dto/update-menu.dto.js';
import { MenusService } from './menus.service.js';

interface MockMenuRow {
  id: string;
  code: string;
  label: string;
  path: string;
  icon: string;
  section: string;
  sortOrder: number;
  badgeText: string | null;
  badgeVariant: string | null;
  activePaths: unknown;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

interface MockRoleRow {
  id: string;
  name: string;
}

interface MockUserRow {
  id: string;
  idRole: string | null;
}

interface MockRoleMenuRow {
  idRole: string;
  idMenu: string;
}

const ROLE_USER_ID = '10000000-0000-4000-8000-000000000001';
const ROLE_ADMIN_ID = '10000000-0000-4000-8000-000000000002';
const ROLE_SA_ID = '10000000-0000-4000-8000-000000000003';
const UNKNOWN_ROLE_ID = '10000000-0000-4000-8000-000000000099';

function makeMenu(overrides: Partial<MockMenuRow> = {}): MockMenuRow {
  return {
    id: '20000000-0000-4000-8000-000000000001',
    code: 'booth_kamera',
    label: 'Booth Kamera',
    path: '/member',
    icon: 'camera',
    section: 'utama',
    sortOrder: 10,
    badgeText: 'Live',
    badgeVariant: 'live',
    activePaths: ['/member', '/user', '/admin'],
    isActive: true,
    createdAt: new Date('2026-12-08T00:00:00Z'),
    updatedAt: new Date('2026-12-08T00:00:00Z'),
    ...overrides,
  };
}

function createMockPrisma({
  menus = [] as MockMenuRow[],
  roles = [
    { id: ROLE_USER_ID, name: ROLE.USER },
    { id: ROLE_ADMIN_ID, name: ROLE.ADMIN },
    { id: ROLE_SA_ID, name: ROLE.SUPER_ADMIN },
  ] as MockRoleRow[],
  users = [] as MockUserRow[],
  roleMenus = [] as MockRoleMenuRow[],
} = {}) {
  const menuStore = menus.map((m) => ({ ...m }));
  const roleStore = roles.map((r) => ({ ...r }));
  const userStore = users.map((u) => ({ ...u }));
  const rmStore = roleMenus.map((rm) => ({ ...rm }));
  let nextId = 100;
  let transactionCount = 0;

  const filterByObj = <T extends object>(
    rows: T[],
    where?: Record<string, unknown>,
  ) => {
    if (!where) return [...rows];
    return rows.filter((row) =>
      Object.entries(where).every(
        ([k, v]) => (row as Record<string, unknown>)[k] === v,
      ),
    );
  };

  const makeOrm = () => ({
    public: {
      Users: {
        whereUnique: vi.fn((where: Record<string, unknown>) => ({
          first: vi.fn(async () => filterByObj(userStore, where)[0] ?? null),
        })),
      },
      Roles: {
        all: vi.fn(async () => [...roleStore]),
      },
      Menus: {
        all: vi.fn(async () => [...menuStore]),
        whereUnique: vi.fn((where: Record<string, unknown>) => ({
          first: vi.fn(async () => filterByObj(menuStore, where)[0] ?? null),
        })),
        where: vi.fn((where: Record<string, unknown>) => ({
          first: vi.fn(async () => filterByObj(menuStore, where)[0] ?? null),
          update: vi.fn(async (data: Record<string, unknown>) => {
            const target = filterByObj(menuStore, where)[0];
            if (!target) return null;
            Object.assign(target, data);
            return { ...target };
          }),
          delete: vi.fn(async () => {
            const target = filterByObj(menuStore, where)[0];
            if (!target) return null;
            const idx = menuStore.findIndex((m) => m.id === target.id);
            if (idx >= 0) menuStore.splice(idx, 1);
            for (let i = rmStore.length - 1; i >= 0; i--) {
              if (rmStore[i].idMenu === target.id) rmStore.splice(i, 1);
            }
            return { ...target };
          }),
        })),
        create: vi.fn(async (data: Partial<MockMenuRow>) => {
          const row = makeMenu({
            ...data,
            id: `20000000-0000-4000-8000-000000000${++nextId}`,
            badgeText: data.badgeText ?? null,
            badgeVariant: data.badgeVariant ?? null,
            activePaths: data.activePaths ?? [],
            isActive: data.isActive ?? true,
            sortOrder: data.sortOrder ?? 0,
          });
          menuStore.push(row);
          return { ...row };
        }),
      },
      RoleMenus: {
        all: vi.fn(async () => [...rmStore]),
        where: vi.fn((where: Record<string, unknown>) => ({
          all: vi.fn(async () => filterByObj(rmStore, where)),
          include: vi.fn((rel: string) => ({
            all: vi.fn(async () =>
              filterByObj(rmStore, where).map((rm) => ({
                ...rm,
                ...(rel === 'menus'
                  ? {
                      menus:
                        menuStore.find((m) => m.id === rm.idMenu) ?? null,
                    }
                  : {}),
              })),
            ),
          })),
          deleteAll: vi.fn(async () => {
            const matches = filterByObj(rmStore, where);
            for (const m of matches) {
              const idx = rmStore.findIndex(
                (r) => r.idRole === m.idRole && r.idMenu === m.idMenu,
              );
              if (idx >= 0) rmStore.splice(idx, 1);
            }
            return matches;
          }),
        })),
        createAll: vi.fn(async (rows: MockRoleMenuRow[]) => {
          for (const r of rows) {
            rmStore.push({ ...r });
          }
          return rows;
        }),
      },
    },
  });

  const orm = makeOrm();
  const db = {
    orm,
    transaction: vi.fn(
      async <T>(fn: (tx: { orm: ReturnType<typeof makeOrm> }) => Promise<T>) => {
        transactionCount += 1;
        return fn({ orm });
      },
    ),
  };

  return {
    prisma: { db } as unknown as PrismaService,
    menuStore,
    rmStore,
    getTransactionCount: () => transactionCount,
  };
}

describe('MenusService', () => {
  it('findMine returns only active menus for the user idRole sorted by section then sortOrder', async () => {
    const menuBooth = makeMenu({
      id: '20000000-0000-4000-8000-000000000001',
      code: 'booth_kamera',
      label: 'Booth Kamera',
      path: '/member',
      section: 'utama',
      sortOrder: 10,
      badgeText: 'Live',
      badgeVariant: 'live',
      activePaths: ['/member', '/user', '/admin'],
      isActive: true,
    });
    const menuGaleri = makeMenu({
      id: '20000000-0000-4000-8000-000000000002',
      code: 'galeri_foto',
      label: 'Galeri Foto',
      path: '/galeri',
      icon: 'galeri',
      section: 'utama',
      sortOrder: 20,
      badgeText: null,
      badgeVariant: null,
      activePaths: [],
      isActive: true,
    });
    const menuEditor = makeMenu({
      id: '20000000-0000-4000-8000-000000000003',
      code: 'studio_editor',
      label: 'Studio Editor',
      path: '/editor',
      icon: 'editor',
      section: 'admin',
      sortOrder: 5,
      badgeText: 'VIP',
      badgeVariant: 'vip',
      activePaths: [],
      isActive: true,
    });
    const menuInactive = makeMenu({
      id: '20000000-0000-4000-8000-000000000004',
      code: 'hidden_menu',
      label: 'Hidden',
      path: '/paket-view',
      section: 'utama',
      sortOrder: 1,
      isActive: false,
    });
    const menuSuper = makeMenu({
      id: '20000000-0000-4000-8000-000000000005',
      code: 'manajemen_role',
      label: 'Manajemen Role',
      path: '/role',
      icon: 'role',
      section: 'superadmin',
      sortOrder: 1,
      isActive: true,
    });

    const { prisma } = createMockPrisma({
      menus: [menuSuper, menuEditor, menuGaleri, menuInactive, menuBooth],
      users: [{ id: 'user-admin', idRole: ROLE_ADMIN_ID }],
      roleMenus: [
        { idRole: ROLE_ADMIN_ID, idMenu: menuEditor.id },
        { idRole: ROLE_ADMIN_ID, idMenu: menuGaleri.id },
        { idRole: ROLE_ADMIN_ID, idMenu: menuBooth.id },
        { idRole: ROLE_ADMIN_ID, idMenu: menuInactive.id },
        { idRole: ROLE_SA_ID, idMenu: menuSuper.id },
      ],
    });
    const service = new MenusService(prisma);

    // Token role name sengaja berbeda untuk memastikan query memakai idRole dari baris user
    const actor: AuthUser = { id: 'user-admin', role: ROLE.SUPER_ADMIN };
    const result = await service.findMine(actor);

    expect(result.map((m) => m.code)).toEqual([
      'booth_kamera',
      'galeri_foto',
      'studio_editor',
    ]);
    expect(result[0].badge).toEqual({ text: 'Live', variant: 'live' });
    expect(result[0].activePaths).toEqual(['/member', '/user', '/admin']);
    expect(result[1].badge).toBeNull();
    expect(result[1].activePaths).toEqual([]);
  });

  it('findMine returns an empty array instead of throwing when user has no role or is missing', async () => {
    const { prisma } = createMockPrisma({
      menus: [makeMenu()],
      users: [{ id: 'user-no-role', idRole: null }],
    });
    const service = new MenusService(prisma);

    await expect(
      service.findMine({ id: 'user-no-role', role: ROLE.USER }),
    ).resolves.toEqual([]);
    await expect(
      service.findMine({ id: 'user-missing', role: ROLE.USER }),
    ).resolves.toEqual([]);
  });

  it('create rejects duplicate menu code with 409 ConflictException', async () => {
    const { prisma } = createMockPrisma({
      menus: [makeMenu({ code: 'booth_kamera' })],
    });
    const service = new MenusService(prisma);

    await expect(
      service.create({
        code: 'booth_kamera',
        label: 'Duplikat',
        path: '/member',
        icon: 'camera',
        section: 'utama',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('setRoles replaces old role mappings completely inside a transaction', async () => {
    const menu = makeMenu();
    const { prisma, rmStore, getTransactionCount } = createMockPrisma({
      menus: [menu],
      roleMenus: [
        { idRole: ROLE_USER_ID, idMenu: menu.id },
        { idRole: ROLE_ADMIN_ID, idMenu: menu.id },
      ],
    });
    const service = new MenusService(prisma);

    const updated = await service.setRoles(menu.id, [ROLE_SA_ID, ROLE_SA_ID]);

    expect(getTransactionCount()).toBe(1);
    expect(updated.roleIds).toEqual([ROLE_SA_ID]);
    expect(rmStore).toEqual([{ idRole: ROLE_SA_ID, idMenu: menu.id }]);
  });

  it('setRoles rejects unknown role UUIDs and leaves existing mappings untouched', async () => {
    const menu = makeMenu();
    const { prisma, rmStore, getTransactionCount } = createMockPrisma({
      menus: [menu],
      roleMenus: [{ idRole: ROLE_USER_ID, idMenu: menu.id }],
    });
    const service = new MenusService(prisma);

    await expect(
      service.setRoles(menu.id, [ROLE_ADMIN_ID, UNKNOWN_ROLE_ID]),
    ).rejects.toThrow(BadRequestException);

    expect(getTransactionCount()).toBe(0);
    expect(rmStore).toEqual([{ idRole: ROLE_USER_ID, idMenu: menu.id }]);
  });

  it('create with unknown roleIds rejects and saves neither menu nor mappings', async () => {
    const { prisma, menuStore, rmStore } = createMockPrisma();
    const service = new MenusService(prisma);

    await expect(
      service.create({
        code: 'menu_baru',
        label: 'Menu Baru',
        path: '/manajemen-menu',
        icon: 'menu',
        section: 'superadmin',
        roleIds: [UNKNOWN_ROLE_ID],
      }),
    ).rejects.toThrow(BadRequestException);

    expect(menuStore).toHaveLength(0);
    expect(rmStore).toHaveLength(0);
  });

  it('update and remove throw NotFoundException for unknown menu id', async () => {
    const { prisma } = createMockPrisma();
    const service = new MenusService(prisma);

    await expect(
      service.update('20000000-0000-4000-8000-000000000999', { label: 'X' }),
    ).rejects.toThrow(NotFoundException);
    await expect(
      service.remove('20000000-0000-4000-8000-000000000999'),
    ).rejects.toThrow(NotFoundException);
  });
});

describe('Menu DTO validation', () => {
  const pipe = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  });

  it('accepts valid CreateMenuDto and rejects invalid code/path/icon/section/activePaths', async () => {
    const valid = (await pipe.transform(
      {
        code: 'menu_test_1',
        label: 'Menu Tes',
        path: '/manajemen-menu',
        icon: 'menu',
        section: 'superadmin',
        sortOrder: 90,
        badgeText: '',
        activePaths: ['/manajemen-menu'],
        isActive: true,
        roleIds: [ROLE_SA_ID],
      },
      { type: 'body', metatype: CreateMenuDto },
    )) as CreateMenuDto;

    expect(valid.code).toBe('menu_test_1');
    expect(valid.badgeText).toBeNull();

    await expect(
      pipe.transform(
        {
          code: 'Bad-Code!',
          label: 'X',
          path: '/member',
          icon: 'menu',
          section: 'utama',
        },
        { type: 'body', metatype: CreateMenuDto },
      ),
    ).rejects.toThrow();

    await expect(
      pipe.transform(
        {
          code: 'ok_code',
          label: 'X',
          path: 'no-leading-slash',
          icon: 'menu',
          section: 'utama',
        },
        { type: 'body', metatype: CreateMenuDto },
      ),
    ).rejects.toThrow();

    await expect(
      pipe.transform(
        {
          code: 'ok_code',
          label: 'X',
          path: '/member',
          icon: 'unknown_icon',
          section: 'utama',
        },
        { type: 'body', metatype: CreateMenuDto },
      ),
    ).rejects.toThrow();
  });

  it('UpdateMenuDto strips/forbids code changes and SetMenuRolesDto validates UUID v4 array', async () => {
    const mainPipe = new ValidationPipe({ whitelist: true, transform: true });
    const stripped = (await mainPipe.transform(
      { code: 'renamed_code', label: 'Baru' },
      { type: 'body', metatype: UpdateMenuDto },
    )) as Record<string, unknown>;
    expect('code' in stripped).toBe(false);
    expect(stripped.label).toBe('Baru');

    await expect(
      pipe.transform(
        { code: 'renamed_code', label: 'Baru' },
        { type: 'body', metatype: UpdateMenuDto },
      ),
    ).rejects.toThrow();

    await expect(
      pipe.transform(
        { roleIds: ['not-a-uuid'] },
        { type: 'body', metatype: SetMenuRolesDto },
      ),
    ).rejects.toThrow();
  });
});
