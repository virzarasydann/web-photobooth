import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { Scalars } from '@prisma/orm-postgres/family-contract/types';
import { Models } from '../prisma/contract.js';
import { CreateGalleryDto } from './dto/create-gallery.dto.js';
import { UpdateGalleryDto } from './dto/update-gallery.dto.js';
import * as fs from 'fs';
import { join } from 'path';

export type Gallery = Scalars<Models.public_Galleries>;

@Injectable()
export class GalleriesService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  // Pemilik foto selalu diambil dari token (userId), bukan dari body request.
  async create(
    createGalleryDto: CreateGalleryDto,
    userId: string,
  ): Promise<Gallery> {
    return this.prisma.db.orm.public.Galleries.create({
      path: createGalleryDto.path,
      idTemplates: createGalleryDto.idTemplates,
      idUsers: userId,
    });
  }

  // Setiap user (termasuk admin & superadmin) hanya melihat fotonya sendiri.
  async findAll(userId: string): Promise<Gallery[]> {
    return this.prisma.db.orm.public.Galleries.where({ idUsers: userId }).all();
  }

  async findOne(id: string, userId: string): Promise<Gallery> {
    return this.findOwnedGallery(id, userId);
  }

  async update(
    id: string,
    updateGalleryDto: UpdateGalleryDto,
    userId: string,
  ): Promise<Gallery> {
    await this.findOwnedGallery(id, userId);
    // Pemilik foto tidak boleh dipindah ke user lain lewat body
    updateGalleryDto.idUsers = userId;

    const updated = await this.prisma.db.orm.public.Galleries.where({
      id,
    }).update(updateGalleryDto);
    if (!updated) {
      throw new NotFoundException(
        `Galeri foto dengan ID ${id} tidak ditemukan`,
      );
    }
    return updated;
  }

  async remove(id: string, userId: string): Promise<Gallery> {
    const gallery = await this.findOwnedGallery(id, userId);

    const deleted = await this.prisma.db.orm.public.Galleries.where({
      id,
    }).delete();
    if (!deleted) {
      throw new NotFoundException(
        `Galeri foto dengan ID ${id} tidak ditemukan`,
      );
    }

    if (gallery.path) {
      try {
        const fullFilePath = join(process.cwd(), gallery.path);
        if (fs.existsSync(fullFilePath)) {
          fs.unlinkSync(fullFilePath);
        }
      } catch (err) {
        console.warn(`Gagal menghapus file fisik ${gallery.path}:`, err);
      }
    }

    return deleted;
  }

  // Cari foto, lalu pastikan foto itu milik user yang sedang login.
  private async findOwnedGallery(id: string, userId: string): Promise<Gallery> {
    const gallery = await this.prisma.db.orm.public.Galleries.whereUnique({
      id,
    }).first();
    if (!gallery) {
      throw new NotFoundException(
        `Galeri foto dengan ID ${id} tidak ditemukan`,
      );
    }
    if (gallery.idUsers !== userId) {
      throw new ForbiddenException(
        'Anda hanya boleh mengakses foto milik Anda sendiri',
      );
    }
    return gallery;
  }
}
