import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as fs from 'fs';
import { resolve, sep } from 'path';
import { and, or } from '@prisma/orm-postgres/orm-client';
import type { Scalars } from '@prisma/orm-postgres/family-contract/types';
import { Models } from '../prisma/contract.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ROLE } from '../auth/constants/roles.constant.js';
import type { AuthUser } from '../auth/strategies/jwt.strategy.js';
import type {
  CreateTemplateDto,
  SlotConfigDto,
} from './dto/create-template.dto.js';
import type { UpdateTemplateDto } from './dto/update-template.dto.js';

export type TemplateRecord = Scalars<Models.public_Templates>;

function toPlainSlotConfigs(configs: SlotConfigDto[]) {
  return configs.map((c) => ({
    slotIndex: Number(c.slotIndex),
    shape: String(c.shape),
    x: Number(c.x),
    y: Number(c.y),
    width: Number(c.width),
    height: Number(c.height),
  }));
}

const TEMPLATES_UPLOAD_ROOT = () =>
  resolve(process.cwd(), 'uploads', 'templates');

function validateClientBackgroundUrl(
  rawUrl: string,
  existingUrl?: string | null,
): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new BadRequestException('backgroundUrl tidak boleh kosong');
  }
  if (
    trimmed.includes('\0') ||
    /(^|[\\/])\.\.([\\/]|$)/.test(trimmed) ||
    /%2e%2e/i.test(trimmed)
  ) {
    throw new BadRequestException('backgroundUrl tidak valid');
  }
  const normalized = trimmed.replace(/^\/+/, '');
  if (normalized.toLowerCase().startsWith('uploads/')) {
    const existingNormalized = existingUrl?.replace(/^\/+/, '') ?? '';
    if (!existingNormalized || normalized !== existingNormalized) {
      throw new BadRequestException(
        'Path uploads/ hanya boleh berasal dari upload file background',
      );
    }
  }
  return trimmed;
}

function removeLocalTemplateFile(backgroundUrl?: string | null) {
  if (!backgroundUrl) return;
  const normalized = backgroundUrl.trim().replace(/^\/+/, '');
  if (!normalized.startsWith('uploads/templates/')) return;
  const root = TEMPLATES_UPLOAD_ROOT();
  const fullPath = resolve(process.cwd(), normalized);
  if (!fullPath.startsWith(`${root}${sep}`)) {
    return;
  }
  try {
    if (fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
    }
  } catch (err) {
    console.warn(`Gagal menghapus file template ${normalized}:`, err);
  }
}

@Injectable()
export class TemplatesService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  // Template yang sudah di-soft delete (isDeleted = true) tidak pernah ditampilkan.
  async findPublic(user?: AuthUser): Promise<TemplateRecord[]> {
    if (!user) {
      return this.prisma.db.orm.public.Templates.where((t) =>
        and(
          t.status.eq('published'),
          t.accessLevel.eq('guest'),
          t.isDeleted.eq(false),
        ),
      )
        .orderBy((t) => t.createdAt.asc())
        .all();
    }

    return this.prisma.db.orm.public.Templates.where((t) =>
      and(
        t.isDeleted.eq(false),
        or(
          t.status.eq('published'),
          and(t.ownerId.eq(user.id), t.status.eq('draft')),
        ),
      ),
    )
      .orderBy((t) => t.createdAt.asc())
      .all();
  }

  async findOneVisible(id: string, user?: AuthUser): Promise<TemplateRecord> {
    const template = await this.findExistingById(id);
    if (!this.canView(template, user)) {
      throw new NotFoundException(`Template ${id} tidak ditemukan`);
    }
    return template;
  }

  async findMine(user: AuthUser): Promise<TemplateRecord[]> {
    return this.prisma.db.orm.public.Templates.where({
      ownerId: user.id,
      isDeleted: false,
    })
      .orderBy((t) => t.createdAt.desc())
      .all();
  }

  async findManage(): Promise<TemplateRecord[]> {
    return this.prisma.db.orm.public.Templates.where({ isDeleted: false })
      .orderBy((t) => t.createdAt.desc())
      .all();
  }

  async create(
    dto: CreateTemplateDto,
    user: AuthUser,
    uploadedBackgroundUrl?: string,
  ): Promise<TemplateRecord> {
    const finalBackgroundUrl = uploadedBackgroundUrl
      ? uploadedBackgroundUrl
      : dto.backgroundUrl !== undefined
        ? validateClientBackgroundUrl(dto.backgroundUrl)
        : '';

    if (!finalBackgroundUrl) {
      throw new BadRequestException(
        'Gambar background (file background atau backgroundUrl) wajib diisi',
      );
    }
    if (dto.slotConfigs.length !== dto.slot) {
      throw new BadRequestException(
        `Jumlah slotConfigs (${dto.slotConfigs.length}) harus sama dengan slot (${dto.slot})`,
      );
    }

    const isSuperAdmin = user.role === ROLE.SUPER_ADMIN;

    return this.prisma.db.orm.public.Templates.create({
      name: dto.name.trim(),
      description: dto.description ?? null,
      backgroundUrl: finalBackgroundUrl,
      slot: dto.slot,
      isOverlay: dto.isOverlay ?? false,
      slotConfigs: toPlainSlotConfigs(dto.slotConfigs),
      status: isSuperAdmin ? (dto.status ?? 'draft') : 'draft',
      accessLevel: isSuperAdmin ? (dto.accessLevel ?? 'user') : 'user',
      ownerId: isSuperAdmin ? null : user.id,
    });
  }

  async update(
    id: string,
    dto: UpdateTemplateDto,
    user: AuthUser,
    uploadedBackgroundUrl?: string,
  ): Promise<TemplateRecord> {
    const existing = await this.findExistingById(id);

    const isSuperAdmin = user.role === ROLE.SUPER_ADMIN;
    if (!isSuperAdmin && existing.ownerId !== user.id) {
      throw new ForbiddenException(
        'Anda hanya boleh mengubah template milik Anda sendiri',
      );
    }

    const nextSlot = dto.slot ?? existing.slot ?? 0;
    const nextSlotConfigs =
      dto.slotConfigs !== undefined
        ? toPlainSlotConfigs(dto.slotConfigs)
        : Array.isArray(existing.slotConfigs)
          ? existing.slotConfigs
          : [];
    if (
      (dto.slot !== undefined || dto.slotConfigs !== undefined) &&
      nextSlotConfigs.length !== nextSlot
    ) {
      throw new BadRequestException(
        `Jumlah slotConfigs (${nextSlotConfigs.length}) harus sama dengan slot (${nextSlot})`,
      );
    }

    let nextBackgroundUrl: string | undefined;
    if (uploadedBackgroundUrl) {
      nextBackgroundUrl = uploadedBackgroundUrl;
    } else if (dto.backgroundUrl !== undefined) {
      nextBackgroundUrl = validateClientBackgroundUrl(
        dto.backgroundUrl,
        existing.backgroundUrl,
      );
    }

    const updateData: Record<string, unknown> = {
      updatedAt: new Date(),
    };
    if (dto.name !== undefined) updateData.name = dto.name.trim();
    if (dto.description !== undefined) updateData.description = dto.description;
    if (nextBackgroundUrl !== undefined) {
      updateData.backgroundUrl = nextBackgroundUrl;
    }
    if (dto.slot !== undefined) updateData.slot = dto.slot;
    if (dto.isOverlay !== undefined) updateData.isOverlay = dto.isOverlay;
    if (dto.slotConfigs !== undefined) {
      updateData.slotConfigs = nextSlotConfigs;
    }

    // Hanya Super Admin yang boleh mengubah status dan accessLevel.
    // ownerId tidak pernah diterima dari body.
    if (isSuperAdmin) {
      if (dto.status !== undefined) updateData.status = dto.status;
      if (dto.accessLevel !== undefined) {
        updateData.accessLevel = dto.accessLevel;
      }
    }

    const updated = await this.prisma.db.orm.public.Templates.where({
      id,
    }).update(updateData);
    if (!updated) {
      throw new NotFoundException(`Template ${id} tidak ditemukan`);
    }

    if (
      nextBackgroundUrl !== undefined &&
      existing.backgroundUrl &&
      existing.backgroundUrl !== nextBackgroundUrl
    ) {
      removeLocalTemplateFile(existing.backgroundUrl);
    }

    return updated;
  }

  async remove(id: string, user: AuthUser): Promise<{ message: string }> {
    const existing = await this.findExistingById(id);

    const isSuperAdmin = user.role === ROLE.SUPER_ADMIN;
    if (!isSuperAdmin && existing.ownerId !== user.id) {
      throw new ForbiddenException(
        'Anda hanya boleh menghapus template milik Anda sendiri',
      );
    }

    // Hanya template draft yang boleh dihapus, untuk semua role.
    // Template published/disabled disembunyikan dengan mengubah status ke disabled.
    if (existing.status !== 'draft') {
      throw new ForbiddenException(
        isSuperAdmin
          ? 'Template yang sudah dipublish atau dinonaktifkan tidak bisa dihapus. Ubah statusnya menjadi disabled untuk menyembunyikannya.'
          : 'Admin hanya boleh menghapus template yang masih berstatus draft',
      );
    }

    // Soft delete: baris tidak dihapus dari database, hanya ditandai terhapus.
    // Foto galeri yang memakai template ini tetap aman (relasi foreign key tidak putus),
    // jadi file background juga dibiarkan.
    const now = new Date();
    const deleted = await this.prisma.db.orm.public.Templates.where({
      id,
    }).update({ isDeleted: true, deletedAt: now, updatedAt: now });
    if (!deleted) {
      throw new NotFoundException(`Template ${id} tidak ditemukan`);
    }

    return { message: `Template ${id} berhasil dihapus` };
  }

  // Ambil template berdasarkan id. Template yang tidak ada atau sudah
  // di-soft delete dianggap tidak ditemukan (404).
  private async findExistingById(id: string): Promise<TemplateRecord> {
    const template = await this.prisma.db.orm.public.Templates.whereUnique({
      id,
    }).first();
    if (!template || template.isDeleted) {
      throw new NotFoundException(`Template ${id} tidak ditemukan`);
    }
    return template;
  }

  private canView(template: TemplateRecord, user?: AuthUser): boolean {
    if (!user) {
      return (
        template.status === 'published' && template.accessLevel === 'guest'
      );
    }
    if (user.role === ROLE.SUPER_ADMIN) {
      return true;
    }
    if (template.status === 'published') {
      return true;
    }
    return template.ownerId === user.id && template.status === 'draft';
  }
}
