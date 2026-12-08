import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Scalars } from '@prisma/orm-postgres/family-contract/types';
import { Models } from '../prisma/contract.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AuthUser } from '../auth/strategies/jwt.strategy.js';
import type { CreateMenuDto } from './dto/create-menu.dto.js';
import type { UpdateMenuDto } from './dto/update-menu.dto.js';

export type MenuRecord = Scalars<Models.public_Menus>;

export interface MenuBadge {
  text: string;
  variant: string;
}

export interface SidebarMenuItem {
  id: string;
  code: string;
  label: string;
  path: string;
  icon: string;
  section: string;
  sortOrder: number;
  badge: MenuBadge | null;
  badgeText: string | null;
  badgeVariant: string | null;
  activePaths: string[];
  isActive: boolean;
}

export interface ManagedMenuItem extends SidebarMenuItem {
  roleIds: string[];
  createdAt: Date;
  updatedAt: Date;
}

const SECTION_ORDER: Record<string, number> = {
  utama: 0,
  admin: 1,
  superadmin: 2,
};

function compareMenus(
  a: Pick<MenuRecord, 'section' | 'sortOrder' | 'code'>,
  b: Pick<MenuRecord, 'section' | 'sortOrder' | 'code'>,
): number {
  const secDiff =
    (SECTION_ORDER[a.section] ?? 99) - (SECTION_ORDER[b.section] ?? 99);
  if (secDiff !== 0) return secDiff;
  if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
  return a.code.localeCompare(b.code);
}

function normalizeActivePaths(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string');
}

function formatSidebarMenu(row: MenuRecord): SidebarMenuItem {
  return {
    id: row.id,
    code: row.code,
    label: row.label,
    path: row.path,
    icon: row.icon,
    section: row.section,
    sortOrder: row.sortOrder,
    badge: row.badgeText
      ? { text: row.badgeText, variant: row.badgeVariant ?? 'live' }
      : null,
    badgeText: row.badgeText ?? null,
    badgeVariant: row.badgeVariant ?? null,
    activePaths: normalizeActivePaths(row.activePaths),
    isActive: row.isActive,
  };
}

function formatManagedMenu(
  row: MenuRecord,
  roleIds: string[],
): ManagedMenuItem {
  return {
    ...formatSidebarMenu(row),
    roleIds,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

@Injectable()
export class MenusService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  // Mengambil id_role dari baris user berdasarkan id di token, bukan dari nama role di token.
  async findMine(user: AuthUser): Promise<SidebarMenuItem[]> {
    const userRow = await this.prisma.db.orm.public.Users.whereUnique({
      id: user.id,
    }).first();
    if (!userRow?.idRole) {
      return [];
    }

    const roleMenus = await this.prisma.db.orm.public.RoleMenus.where({
      idRole: userRow.idRole,
    })
      .include('menus')
      .all();

    return roleMenus
      .map((rm) => rm.menus)
      .filter((menu): menu is MenuRecord => Boolean(menu && menu.isActive))
      .sort(compareMenus)
      .map(formatSidebarMenu);
  }

  async findAll(): Promise<ManagedMenuItem[]> {
    const [menus, roleMenus] = await Promise.all([
      this.prisma.db.orm.public.Menus.all(),
      this.prisma.db.orm.public.RoleMenus.all(),
    ]);

    const roleIdsByMenu = new Map<string, string[]>();
    for (const rm of roleMenus) {
      const list = roleIdsByMenu.get(rm.idMenu) ?? [];
      list.push(rm.idRole);
      roleIdsByMenu.set(rm.idMenu, list);
    }

    return [...menus]
      .sort(compareMenus)
      .map((menu) => formatManagedMenu(menu, roleIdsByMenu.get(menu.id) ?? []));
  }

  async create(dto: CreateMenuDto): Promise<ManagedMenuItem> {
    const existing = await this.prisma.db.orm.public.Menus.where({
      code: dto.code,
    }).first();
    if (existing) {
      throw new ConflictException(`Kode menu "${dto.code}" sudah terdaftar`);
    }

    const uniqueRoleIds = dto.roleIds ? [...new Set(dto.roleIds)] : [];
    if (uniqueRoleIds.length > 0) {
      await this.assertRolesExist(uniqueRoleIds);
    }

    let created: MenuRecord;
    try {
      created = await this.prisma.db.transaction(async (tx) => {
        const menu = await tx.orm.public.Menus.create({
          code: dto.code,
          label: dto.label,
          path: dto.path,
          icon: dto.icon,
          section: dto.section,
          sortOrder: dto.sortOrder ?? 0,
          badgeText: dto.badgeText ?? null,
          badgeVariant: dto.badgeText ? (dto.badgeVariant ?? null) : null,
          activePaths: dto.activePaths ?? [],
          isActive: dto.isActive ?? true,
        });

        if (uniqueRoleIds.length > 0) {
          await tx.orm.public.RoleMenus.createAll(
            uniqueRoleIds.map((idRole) => ({
              idRole,
              idMenu: menu.id,
            })),
          );
        }

        return menu;
      });
    } catch (err: unknown) {
      const pgCode =
        (err as { code?: string; cause?: { code?: string } })?.code ??
        (err as { cause?: { code?: string } })?.cause?.code;
      if (pgCode === '23505') {
        throw new ConflictException(`Kode menu "${dto.code}" sudah terdaftar`);
      }
      throw err;
    }

    return formatManagedMenu(created, uniqueRoleIds);
  }

  async update(id: string, dto: UpdateMenuDto): Promise<ManagedMenuItem> {
    const existing = await this.prisma.db.orm.public.Menus.whereUnique({
      id,
    }).first();
    if (!existing) {
      throw new NotFoundException(`Menu ${id} tidak ditemukan`);
    }

    const updateData: Record<string, unknown> = {
      updatedAt: new Date(),
    };
    if (dto.label !== undefined) updateData.label = dto.label;
    if (dto.path !== undefined) updateData.path = dto.path;
    if (dto.icon !== undefined) updateData.icon = dto.icon;
    if (dto.section !== undefined) updateData.section = dto.section;
    if (dto.sortOrder !== undefined) updateData.sortOrder = dto.sortOrder;
    const effectiveBadgeText =
      dto.badgeText !== undefined ? dto.badgeText : existing.badgeText;
    if (dto.badgeText !== undefined) {
      updateData.badgeText = dto.badgeText;
    }
    if (effectiveBadgeText === null) {
      if (dto.badgeText !== undefined || dto.badgeVariant !== undefined) {
        updateData.badgeVariant = null;
      }
    } else if (dto.badgeVariant !== undefined) {
      updateData.badgeVariant = dto.badgeVariant;
    }
    if (dto.activePaths !== undefined) updateData.activePaths = dto.activePaths;
    if (dto.isActive !== undefined) updateData.isActive = dto.isActive;

    const updated = await this.prisma.db.orm.public.Menus.where({ id }).update(
      updateData,
    );
    if (!updated) {
      throw new NotFoundException(`Menu ${id} tidak ditemukan`);
    }

    const roleMenus = await this.prisma.db.orm.public.RoleMenus.where({
      idMenu: id,
    }).all();

    return formatManagedMenu(
      updated,
      roleMenus.map((rm) => rm.idRole),
    );
  }

  async setRoles(id: string, roleIds: string[]): Promise<ManagedMenuItem> {
    const existing = await this.prisma.db.orm.public.Menus.whereUnique({
      id,
    }).first();
    if (!existing) {
      throw new NotFoundException(`Menu ${id} tidak ditemukan`);
    }

    const uniqueRoleIds = [...new Set(roleIds)];
    if (uniqueRoleIds.length > 0) {
      await this.assertRolesExist(uniqueRoleIds);
    }

    await this.prisma.db.transaction(async (tx) => {
      await tx.orm.public.RoleMenus.where({ idMenu: id }).deleteAll();
      if (uniqueRoleIds.length > 0) {
        await tx.orm.public.RoleMenus.createAll(
          uniqueRoleIds.map((idRole) => ({
            idRole,
            idMenu: id,
          })),
        );
      }
    });

    return formatManagedMenu(existing, uniqueRoleIds);
  }

  async remove(id: string): Promise<{ message: string }> {
    const deleted = await this.prisma.db.orm.public.Menus.where({
      id,
    }).delete();
    if (!deleted) {
      throw new NotFoundException(`Menu ${id} tidak ditemukan`);
    }
    return { message: `Menu ${id} berhasil dihapus` };
  }

  private async assertRolesExist(roleIds: string[]): Promise<void> {
    const roles = await this.prisma.db.orm.public.Roles.all();
    const validIds = new Set(roles.map((role) => role.id));
    const missing = roleIds.filter((roleId) => !validIds.has(roleId));
    if (missing.length > 0) {
      throw new BadRequestException(
        `Role tidak ditemukan: ${missing.join(', ')}`,
      );
    }
  }
}
