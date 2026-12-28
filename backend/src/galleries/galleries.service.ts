import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  GoneException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'crypto';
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
  mimeType?: string;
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
  originalReady: boolean;
  uploadSecret: string | null;
}

export interface AttachOriginalInput {
  token: string;
  secret: string | undefined;
  absolutePath: string;
}

export interface AttachOriginalResult {
  width: number;
  height: number;
  originalBytes: number;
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
  hasOriginal: boolean;
  originalPending: boolean;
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

interface PendingOriginalUpload {
  secretHash: string;
  expiresAt: number;
}

const PNG_SIGNATURE = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);
const JPEG_SIGNATURE = Buffer.from([0xff, 0xd8, 0xff]);
const MIN_PNG_BYTES = 33;
const MIN_JPEG_BYTES = 16;
const MAX_PNG_DIMENSION = 32768;
const SHARE_TOKEN_BYTES = 32;
const SHARE_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const PENDING_ORIGINAL_TTL_MS = 10 * 60 * 1000;
const PENDING_ORIGINAL_MAX_ENTRIES = 5_000;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{16,128}$/;

// Keep preview and compressed downloads well under the 5-10 MB mobile ceiling.
export const MAX_COMPRESSED_BYTES = 5 * 1024 * 1024;
export const MAX_COMPRESSED_UPLOAD_BYTES = 10 * 1024 * 1024;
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
  if (/\.compressed\.jpg$/i.test(originalPath)) {
    return originalPath;
  }
  if (/\.png$/i.test(originalPath)) {
    return originalPath.replace(/\.png$/i, '.compressed.jpg');
  }
  return `${originalPath}.compressed.jpg`;
}

export function getCanonicalOriginalPath(uploadedPath: string): string {
  if (/\.compressed\.jpg$/i.test(uploadedPath)) {
    return uploadedPath.replace(/\.compressed\.jpg$/i, '.png');
  }
  return uploadedPath;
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
  private readonly pendingOriginalUploads = new Map<
    string,
    PendingOriginalUpload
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
    const isCompressedFirst =
      input.mimeType?.toLowerCase() === 'image/jpeg' ||
      /\.compressed\.jpg$/i.test(input.absolutePath);

    const { width, height, bytes } = isCompressedFirst
      ? await this.inspectJpegFile(input.absolutePath)
      : this.inspectPngFile(input.absolutePath);

    if (input.idTemplates) {
      const template = await this.prisma.db.orm.public.Templates.whereUnique({
        id: input.idTemplates,
      }).first();
      // Template yang sudah di-soft delete tidak boleh dipakai untuk foto baru.
      if (!template || template.isDeleted) {
        throw new NotFoundException('Template tidak ditemukan');
      }
    }

    // Store only the SHA-256 digest so a leaked database cannot mint valid share URLs.
    const token = randomBytes(SHARE_TOKEN_BYTES).toString('base64url');
    const shareTokenHash = hashShareToken(token);
    const shareExpiresAt = new Date(Date.now() + SHARE_TTL_MS);
    const canonicalRelativePath = isCompressedFirst
      ? getCanonicalOriginalPath(input.relativePath)
      : input.relativePath;

    await this.prisma.db.orm.public.Galleries.create({
      path: canonicalRelativePath,
      idTemplates: input.idTemplates ?? null,
      idUsers: input.user?.id ?? null,
      shareTokenHash,
      shareExpiresAt,
      width,
      height,
    });

    if (isCompressedFirst) {
      const uploadSecret = randomBytes(SHARE_TOKEN_BYTES).toString('base64url');
      this.registerPendingOriginalUpload(shareTokenHash, uploadSecret);
      return {
        token,
        expiresAt: shareExpiresAt.toISOString(),
        width,
        height,
        bytes,
        compressedBytes: bytes,
        originalReady: false,
        uploadSecret,
      };
    }

    // Generate compressed preview in the background so direct PNG uploads return the QR token immediately.
    void this.ensureCompressedVariant(input.absolutePath);

    return {
      token,
      expiresAt: shareExpiresAt.toISOString(),
      width,
      height,
      bytes,
      compressedBytes: null,
      originalReady: true,
      uploadSecret: null,
    };
  }

  verifyPendingOriginalSecret(
    token: string,
    secret: string | undefined,
  ): boolean {
    if (!TOKEN_PATTERN.test(token) || typeof secret !== 'string') {
      return false;
    }
    if (secret.length < 32 || secret.length > 128) {
      return false;
    }
    const tokenHash = hashShareToken(token);
    const pending = this.pendingOriginalUploads.get(tokenHash);
    if (!pending) return false;
    if (pending.expiresAt <= Date.now()) {
      this.pendingOriginalUploads.delete(tokenHash);
      return false;
    }
    const expected = Buffer.from(pending.secretHash, 'hex');
    const actual = Buffer.from(hashShareToken(secret), 'hex');
    return (
      expected.length === actual.length && timingSafeEqual(expected, actual)
    );
  }

  async attachOriginalPng(
    input: AttachOriginalInput,
  ): Promise<AttachOriginalResult> {
    if (!this.verifyPendingOriginalSecret(input.token, input.secret)) {
      throw new ForbiddenException(
        'Kunci unggah foto asli tidak valid atau sudah kedaluwarsa',
      );
    }

    const gallery = await this.findActiveSharedGallery(input.token);
    if (!gallery.path) {
      throw new NotFoundException('File foto tidak ditemukan');
    }

    const targetPath = this.resolveConfinedGalleryPath(gallery.path);
    if (!targetPath) {
      throw new NotFoundException('File foto tidak ditemukan');
    }

    if (fs.existsSync(targetPath)) {
      this.pendingOriginalUploads.delete(hashShareToken(input.token));
      throw new ConflictException('Foto asli sudah tersedia');
    }

    const { width, height, bytes } = this.inspectPngFile(input.absolutePath);

    fs.renameSync(input.absolutePath, targetPath);
    this.pendingOriginalUploads.delete(hashShareToken(input.token));

    return {
      width,
      height,
      originalBytes: bytes,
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
        }
      } catch {
        originalBytes = null;
      }

      const compressedPath = this.resolveConfinedGalleryPath(
        getCompressedSiblingPath(originalPath),
      );
      if (compressedPath) {
        compressed = await this.readExistingCompressedInfo(compressedPath);
      }
      if (!compressed && originalBytes !== null) {
        compressed = await this.ensureCompressedVariant(originalPath);
      }
    }

    const hasOriginal = originalBytes !== null;
    const tokenHash = gallery.shareTokenHash ?? hashShareToken(token);
    const originalPending =
      !hasOriginal && this.hasPendingOriginalUpload(tokenHash);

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
      hasOriginal,
      originalPending,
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

    if (variant === 'compressed') {
      const compressedPath = this.resolveConfinedGalleryPath(
        getCompressedSiblingPath(absolutePath),
      );
      if (compressedPath) {
        const existingCompressed =
          await this.readExistingCompressedInfo(compressedPath);
        if (existingCompressed) {
          return {
            absolutePath: existingCompressed.absolutePath,
            size: existingCompressed.size,
            contentType: 'image/jpeg',
            filename: 'photobooth-hasil-kompres.jpg',
            variant: 'compressed',
          };
        }
      }

      if (fs.existsSync(absolutePath)) {
        const generated = await this.ensureCompressedVariant(absolutePath);
        if (generated) {
          return {
            absolutePath: generated.absolutePath,
            size: generated.size,
            contentType: 'image/jpeg',
            filename: 'photobooth-hasil-kompres.jpg',
            variant: 'compressed',
          };
        }
      }
    }

    let stat: fs.Stats;
    try {
      stat = fs.statSync(absolutePath);
    } catch {
      throw new NotFoundException(
        variant === 'original'
          ? 'File foto asli belum tersedia'
          : 'File foto tidak ditemukan',
      );
    }
    if (!stat.isFile()) {
      throw new NotFoundException('File foto tidak ditemukan');
    }

    return {
      absolutePath,
      size: stat.size,
      contentType: 'image/png',
      filename: 'photobooth-hasil.png',
      variant: 'original',
    };
  }

  private registerPendingOriginalUpload(
    shareTokenHash: string,
    secret: string,
  ): void {
    const now = Date.now();
    if (this.pendingOriginalUploads.size >= PENDING_ORIGINAL_MAX_ENTRIES) {
      for (const [key, entry] of this.pendingOriginalUploads) {
        if (entry.expiresAt <= now) {
          this.pendingOriginalUploads.delete(key);
        }
      }
    }
    this.pendingOriginalUploads.set(shareTokenHash, {
      secretHash: hashShareToken(secret),
      expiresAt: now + PENDING_ORIGINAL_TTL_MS,
    });
  }

  private hasPendingOriginalUpload(shareTokenHash: string): boolean {
    const pending = this.pendingOriginalUploads.get(shareTokenHash);
    if (!pending) return false;
    if (pending.expiresAt <= Date.now()) {
      this.pendingOriginalUploads.delete(shareTokenHash);
      return false;
    }
    return true;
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
      if (!fs.existsSync(originalAbsolutePath)) {
        fs.unlinkSync(tmpPath);
        return null;
      }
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

  private async inspectJpegFile(filePath: string): Promise<{
    width: number;
    height: number;
    bytes: number;
  }> {
    let stat: fs.Stats;
    try {
      stat = fs.statSync(filePath);
    } catch {
      throw new BadRequestException('File harus berupa gambar JPEG yang valid');
    }

    if (
      !stat.isFile() ||
      stat.size < MIN_JPEG_BYTES ||
      stat.size > MAX_COMPRESSED_UPLOAD_BYTES
    ) {
      throw new BadRequestException(
        'File JPEG harus valid dan maksimal 10 MB',
      );
    }

    const fd = fs.openSync(filePath, 'r');
    const header = Buffer.alloc(3);
    try {
      const bytesRead = fs.readSync(fd, header, 0, 3, 0);
      if (bytesRead < 3 || !header.equals(JPEG_SIGNATURE)) {
        throw new BadRequestException(
          'File harus berupa gambar JPEG yang valid',
        );
      }
    } finally {
      fs.closeSync(fd);
    }

    try {
      const meta = await sharp(filePath).metadata();
      const width = meta.width ?? 0;
      const height = meta.height ?? 0;
      if (
        meta.format !== 'jpeg' ||
        width <= 0 ||
        height <= 0 ||
        width > MAX_PNG_DIMENSION ||
        height > MAX_PNG_DIMENSION
      ) {
        throw new BadRequestException(
          'File harus berupa gambar JPEG yang valid',
        );
      }
      return { width, height, bytes: stat.size };
    } catch (err) {
      if (err instanceof BadRequestException) throw err;
      throw new BadRequestException('File harus berupa gambar JPEG yang valid');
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
