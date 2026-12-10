import {
  BadRequestException,
  ForbiddenException,
  GoneException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHash, randomBytes, randomUUID } from 'crypto';
import sharp from 'sharp';
import { PrismaService } from '../prisma/prisma.service.js';
import type { Scalars } from '@prisma/orm-postgres/family-contract/types';
import { Models } from '../prisma/contract.js';
import { CreateGalleryDto } from './dto/create-gallery.dto.js';
import { UpdateGalleryDto } from './dto/update-gallery.dto.js';
import type { AuthUser } from '../auth/strategies/jwt.strategy.js';
import * as fs from 'fs';
import { join, resolve, sep } from 'path';

export type Gallery = Scalars<Models.public_Galleries>;

export interface ShareUploadInput {
  relativePath: string;
  absolutePath: string;
  idTemplates?: string;
  user?: AuthUser;
}

export type SharedPhotoVariant = 'original' | 'compressed';

export interface ShareUploadResult {
  token: string;
  expiresAt: string;
  width: number;
  height: number;
  bytes: number;
  compressedBytes: number | null;
}

export interface SharedPhotoMetadata {
  width: number | null;
  height: number | null;
  expiresAt: string;
  templateName: string | null;
  originalBytes: number | null;
  compressedBytes: number | null;
  compressedWidth: number | null;
  compressedHeight: number | null;
  hasCompressed: boolean;
}

export interface SharedPhotoFile {
  absolutePath: string;
  size: number;
  contentType: 'image/png' | 'image/jpeg';
  filename: string;
  variant: SharedPhotoVariant;
}

interface CompressedVariantInfo {
  absolutePath: string;
  size: number;
  width: number | null;
  height: number | null;
}

const PNG_SIGNATURE = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);
const MIN_PNG_BYTES = 33;
const MAX_PNG_DIMENSION = 32768;
const SHARE_TOKEN_BYTES = 32;
const SHARE_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{16,128}$/;

// Keep preview and compressed downloads well under the 5-10 MB mobile ceiling.
export const MAX_COMPRESSED_BYTES = 5 * 1024 * 1024;
const COMPRESSION_PRESETS: ReadonlyArray<{
  maxEdge: number | null;
  quality: number;
}> = [
  { maxEdge: null, quality: 86 },
  { maxEdge: null, quality: 78 },
  { maxEdge: null, quality: 70 },
  { maxEdge: 3000, quality: 82 },
  { maxEdge: 2400, quality: 80 },
  { maxEdge: 1920, quality: 76 },
];

export function getCompressedSiblingPath(originalPath: string): string {
  if (/\.png$/i.test(originalPath)) {
    return originalPath.replace(/\.png$/i, '.compressed.jpg');
  }
  return `${originalPath}.compressed.jpg`;
}

export function hashShareToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function parsePngHeader(
  header: Buffer,
): { width: number; height: number } | null {
  if (header.length < 24) return null;
  if (!header.subarray(0, 8).equals(PNG_SIGNATURE)) return null;
  if (header.readUInt32BE(8) !== 13) return null;
  if (header.subarray(12, 16).toString('ascii') !== 'IHDR') return null;
  const width = header.readUInt32BE(16);
  const height = header.readUInt32BE(20);
  if (
    width <= 0 ||
    height <= 0 ||
    width > MAX_PNG_DIMENSION ||
    height > MAX_PNG_DIMENSION
  ) {
    return null;
  }
  return { width, height };
}

@Injectable()
export class GalleriesService {
  private readonly compressionJobs = new Map<
    string,
    Promise<CompressedVariantInfo | null>
  >();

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

  async createShare(input: ShareUploadInput): Promise<ShareUploadResult> {
    const { width, height, bytes } = this.inspectPngFile(input.absolutePath);

    if (input.idTemplates) {
      const template = await this.prisma.db.orm.public.Templates.whereUnique({
        id: input.idTemplates,
      }).first();
      if (!template) {
        throw new NotFoundException('Template tidak ditemukan');
      }
    }

    const compressed = await this.ensureCompressedVariant(input.absolutePath);

    // Store only the SHA-256 digest so a leaked database cannot mint valid share URLs.
    const token = randomBytes(SHARE_TOKEN_BYTES).toString('base64url');
    const shareTokenHash = hashShareToken(token);
    const shareExpiresAt = new Date(Date.now() + SHARE_TTL_MS);

    await this.prisma.db.orm.public.Galleries.create({
      path: input.relativePath,
      idTemplates: input.idTemplates ?? null,
      idUsers: input.user?.id ?? null,
      shareTokenHash,
      shareExpiresAt,
      width,
      height,
    });

    return {
      token,
      expiresAt: shareExpiresAt.toISOString(),
      width,
      height,
      bytes,
      compressedBytes: compressed?.size ?? null,
    };
  }

  async getSharedMetadata(token: string): Promise<SharedPhotoMetadata> {
    const gallery = await this.findActiveSharedGallery(token);
    let templateName: string | null = null;
    if (gallery.idTemplates) {
      const template = await this.prisma.db.orm.public.Templates.whereUnique({
        id: gallery.idTemplates,
      }).first();
      templateName = template?.name ?? null;
    }

    let originalBytes: number | null = null;
    let compressed: CompressedVariantInfo | null = null;
    const originalPath = gallery.path
      ? this.resolveConfinedGalleryPath(gallery.path)
      : null;

    if (originalPath) {
      try {
        const stat = fs.statSync(originalPath);
        if (stat.isFile()) {
          originalBytes = stat.size;
          compressed = await this.ensureCompressedVariant(originalPath);
        }
      } catch {
        originalBytes = null;
      }
    }

    return {
      width: gallery.width ?? null,
      height: gallery.height ?? null,
      expiresAt: new Date(gallery.shareExpiresAt!).toISOString(),
      templateName,
      originalBytes,
      compressedBytes: compressed?.size ?? null,
      compressedWidth: compressed?.width ?? null,
      compressedHeight: compressed?.height ?? null,
      hasCompressed: compressed !== null,
    };
  }

  async getSharedFile(
    token: string,
    variant: SharedPhotoVariant = 'original',
  ): Promise<SharedPhotoFile> {
    const gallery = await this.findActiveSharedGallery(token);
    if (!gallery.path) {
      throw new NotFoundException('File foto tidak ditemukan');
    }

    const absolutePath = this.resolveConfinedGalleryPath(gallery.path);
    if (!absolutePath) {
      throw new NotFoundException('File foto tidak ditemukan');
    }

    let stat: fs.Stats;
    try {
      stat = fs.statSync(absolutePath);
    } catch {
      throw new NotFoundException('File foto tidak ditemukan');
    }
    if (!stat.isFile()) {
      throw new NotFoundException('File foto tidak ditemukan');
    }

    if (variant === 'compressed') {
      const compressed = await this.ensureCompressedVariant(absolutePath);
      if (compressed) {
        return {
          absolutePath: compressed.absolutePath,
          size: compressed.size,
          contentType: 'image/jpeg',
          filename: 'photobooth-hasil-kompres.jpg',
          variant: 'compressed',
        };
      }
    }

    return {
      absolutePath,
      size: stat.size,
      contentType: 'image/png',
      filename: 'photobooth-hasil.png',
      variant: 'original',
    };
  }

  private resolveConfinedGalleryPath(filePath: string): string | null {
    // Canonicalize and confine reads to uploads/galleries to block path traversal.
    const galleriesDir = resolve(process.cwd(), 'uploads', 'galleries');
    const absolutePath = resolve(process.cwd(), filePath);
    if (!absolutePath.startsWith(`${galleriesDir}${sep}`)) {
      return null;
    }
    return absolutePath;
  }

  private async ensureCompressedVariant(
    originalAbsolutePath: string,
  ): Promise<CompressedVariantInfo | null> {
    const galleriesDir = resolve(process.cwd(), 'uploads', 'galleries');
    const resolvedOriginal = resolve(originalAbsolutePath);
    if (!resolvedOriginal.startsWith(`${galleriesDir}${sep}`)) {
      return null;
    }

    const compressedPath = resolve(getCompressedSiblingPath(resolvedOriginal));
    if (!compressedPath.startsWith(`${galleriesDir}${sep}`)) {
      return null;
    }

    const existing = await this.readExistingCompressedInfo(compressedPath);
    if (existing) {
      return existing;
    }

    const pending = this.compressionJobs.get(compressedPath);
    if (pending) {
      return pending;
    }

    const job = this.generateCompressedVariant(
      resolvedOriginal,
      compressedPath,
    ).finally(() => {
      this.compressionJobs.delete(compressedPath);
    });
    this.compressionJobs.set(compressedPath, job);
    return job;
  }

  private async readExistingCompressedInfo(
    compressedPath: string,
  ): Promise<CompressedVariantInfo | null> {
    let stat: fs.Stats;
    try {
      stat = fs.statSync(compressedPath);
    } catch {
      return null;
    }
    if (!stat.isFile() || stat.size === 0) {
      return null;
    }
    try {
      const meta = await sharp(compressedPath).metadata();
      return {
        absolutePath: compressedPath,
        size: stat.size,
        width: meta.width ?? null,
        height: meta.height ?? null,
      };
    } catch {
      return {
        absolutePath: compressedPath,
        size: stat.size,
        width: null,
        height: null,
      };
    }
  }

  private async generateCompressedVariant(
    originalAbsolutePath: string,
    compressedPath: string,
  ): Promise<CompressedVariantInfo | null> {
    let bestBuffer: Buffer | null = null;
    let bestWidth: number | null = null;
    let bestHeight: number | null = null;

    try {
      for (const preset of COMPRESSION_PRESETS) {
        let pipeline = sharp(originalAbsolutePath).flatten({
          background: '#ffffff',
        });
        if (preset.maxEdge !== null) {
          pipeline = pipeline.resize({
            width: preset.maxEdge,
            height: preset.maxEdge,
            fit: 'inside',
            withoutEnlargement: true,
          });
        }
        const { data, info } = await pipeline
          .jpeg({ quality: preset.quality, progressive: true })
          .toBuffer({ resolveWithObject: true });

        bestBuffer = data;
        bestWidth = info.width;
        bestHeight = info.height;

        if (data.length <= MAX_COMPRESSED_BYTES) {
          break;
        }
      }
    } catch {
      return null;
    }

    if (!bestBuffer || bestBuffer.length === 0) {
      return null;
    }

    const tmpPath = `${compressedPath}.${randomUUID().slice(0, 8)}.tmp`;
    try {
      fs.writeFileSync(tmpPath, bestBuffer);
      fs.renameSync(tmpPath, compressedPath);
      return {
        absolutePath: compressedPath,
        size: bestBuffer.length,
        width: bestWidth,
        height: bestHeight,
      };
    } catch {
      try {
        if (fs.existsSync(tmpPath)) {
          fs.unlinkSync(tmpPath);
        }
      } catch {
        // Best-effort temp cleanup.
      }
      return null;
    }
  }

  private inspectPngFile(filePath: string): {
    width: number;
    height: number;
    bytes: number;
  } {
    let stat: fs.Stats;
    try {
      stat = fs.statSync(filePath);
    } catch {
      throw new BadRequestException('File harus berupa gambar PNG yang valid');
    }

    if (!stat.isFile() || stat.size < MIN_PNG_BYTES) {
      throw new BadRequestException('File harus berupa gambar PNG yang valid');
    }

    // Verify magic signature and IHDR from raw file bytes instead of trusting MIME or extension.
    const fd = fs.openSync(filePath, 'r');
    const header = Buffer.alloc(24);
    try {
      const bytesRead = fs.readSync(fd, header, 0, 24, 0);
      if (bytesRead < 24) {
        throw new BadRequestException(
          'File harus berupa gambar PNG yang valid',
        );
      }
    } finally {
      fs.closeSync(fd);
    }

    const parsed = parsePngHeader(header);
    if (!parsed) {
      throw new BadRequestException('File harus berupa gambar PNG yang valid');
    }

    return { width: parsed.width, height: parsed.height, bytes: stat.size };
  }

  private async findActiveSharedGallery(token: string): Promise<Gallery> {
    if (!TOKEN_PATTERN.test(token)) {
      throw new NotFoundException('Tautan foto tidak ditemukan');
    }

    const gallery = await this.prisma.db.orm.public.Galleries.where({
      shareTokenHash: hashShareToken(token),
    }).first();
    if (!gallery) {
      throw new NotFoundException('Tautan foto tidak ditemukan');
    }

    if (
      !gallery.shareExpiresAt ||
      new Date(gallery.shareExpiresAt).getTime() <= Date.now()
    ) {
      throw new GoneException('Tautan foto sudah kedaluwarsa');
    }

    return gallery;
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
        const compressedPath = getCompressedSiblingPath(fullFilePath);
        if (fs.existsSync(compressedPath)) {
          fs.unlinkSync(compressedPath);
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
