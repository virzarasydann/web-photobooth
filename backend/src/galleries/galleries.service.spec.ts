import {
  BadRequestException,
  ForbiddenException,
  GoneException,
  HttpException,
  HttpStatus,
  NotFoundException,
} from '@nestjs/common';
import { createHash } from 'crypto';
import * as fs from 'fs';
import { join } from 'path';
import sharp from 'sharp';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ROLE } from '../auth/constants/roles.constant.js';
import type { AuthUser } from '../auth/strategies/jwt.strategy.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import {
  GalleriesController,
  ShareOriginalUploadGuard,
  ShareRateLimitGuard,
} from './galleries.controller.js';
import {
  GalleriesService,
  MAX_COMPRESSED_BYTES,
  getCanonicalOriginalPath,
  getCompressedSiblingPath,
  type Gallery,
} from './galleries.service.js';

function makeValidPngBuffer(width: number, height: number): Buffer {
  const buf = Buffer.alloc(67);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buf, 0);
  buf.writeUInt32BE(13, 8);
  buf.write('IHDR', 12, 'ascii');
  buf.writeUInt32BE(width, 16);
  buf.writeUInt32BE(height, 20);
  buf[24] = 8;
  buf[25] = 6;
  buf.writeUInt32BE(0, 55);
  buf.write('IEND', 59, 'ascii');
  return buf;
}

function createTempUploadFile(filename: string, data: Buffer): string {
  const dir = join(process.cwd(), 'uploads', 'galleries');
  fs.mkdirSync(dir, { recursive: true });
  const fullPath = join(dir, filename);
  fs.writeFileSync(fullPath, data);
  return fullPath;
}

function createMockPrisma(
  initialGalleries: Gallery[] = [],
  initialTemplates: Array<{
    id: string;
    name: string | null;
    isDeleted?: boolean;
  }> = [],
) {
  const galleries = [...initialGalleries];
  const templates = [...initialTemplates];
  let lastCreateData: Record<string, unknown> | null = null;

  const makeQuery = <T extends Record<string, unknown>>(filtered: T[]) => ({
    first: vi.fn().mockImplementation(async () => filtered[0] ?? null),
    all: vi.fn().mockImplementation(async () => [...filtered]),
    update: vi
      .fn()
      .mockImplementation(async (data: Record<string, unknown>) => {
        const target = filtered[0];
        if (!target) return null;
        Object.assign(target, data);
        return target;
      }),
  });

  const filterRows = <T extends Record<string, unknown>>(
    rows: T[],
    cond: Record<string, unknown>,
  ) =>
    rows.filter((row) =>
      Object.entries(cond).every(([k, v]) => row[k] === v),
    );

  const prisma = {
    db: {
      orm: {
        public: {
          Galleries: {
            where: vi.fn().mockImplementation((cond: Record<string, unknown>) =>
              makeQuery(filterRows(galleries, cond)),
            ),
            whereUnique: vi
              .fn()
              .mockImplementation((cond: Record<string, unknown>) =>
                makeQuery(filterRows(galleries, cond)),
              ),
            create: vi
              .fn()
              .mockImplementation(async (data: Record<string, unknown>) => {
                lastCreateData = data;
                const row = {
                  id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
                  idUsers: null,
                  idTemplates: null,
                  path: null,
                  createdAt: new Date(),
                  updatedAt: new Date(),
                  shareTokenHash: null,
                  shareExpiresAt: null,
                  width: null,
                  height: null,
                  isDeleted: false,
                  deletedAt: null,
                  ...data,
                } as unknown as Gallery;
                galleries.push(row);
                return row;
              }),
          },
          Templates: {
            whereUnique: vi
              .fn()
              .mockImplementation((cond: Record<string, unknown>) =>
                makeQuery(filterRows(templates, cond)),
              ),
          },
        },
      },
    },
  } as unknown as PrismaService;

  return {
    prisma,
    galleries,
    getLastCreateData: () => lastCreateData,
  };
}

const tempFiles: string[] = [];

afterEach(() => {
  while (tempFiles.length > 0) {
    const filePath = tempFiles.pop();
    if (!filePath) continue;
    for (const candidate of [
      filePath,
      getCanonicalOriginalPath(filePath),
      getCompressedSiblingPath(filePath),
    ]) {
      if (fs.existsSync(candidate)) {
        fs.unlinkSync(candidate);
      }
    }
  }
});

describe('GalleriesService share endpoints', () => {
  const validTemplateId = '11111111-1111-4111-8111-111111111111';
  const authUser: AuthUser = {
    id: '22222222-2222-4222-8222-222222222222',
    role: ROLE.USER,
  };

  it('stores only SHA-256 hash of a >=32-byte token, reads PNG dimensions from header, and sets 30-day expiry', async () => {
    const png = makeValidPngBuffer(1200, 3600);
    const filename = `test-share-${Date.now()}-1.png`;
    const fullPath = createTempUploadFile(filename, png);
    tempFiles.push(fullPath);

    const { prisma, getLastCreateData } = createMockPrisma([], [
      { id: validTemplateId, name: 'Strip Retro' },
    ]);
    const service = new GalleriesService(prisma);

    const before = Date.now();
    const result = await service.createShare({
      relativePath: `uploads/galleries/${filename}`,
      absolutePath: fullPath,
      idTemplates: validTemplateId,
      user: undefined,
    });
    const after = Date.now();

    expect(Buffer.from(result.token, 'base64url').length).toBeGreaterThanOrEqual(
      32,
    );
    expect(result.width).toBe(1200);
    expect(result.height).toBe(3600);
    expect(result.bytes).toBe(png.length);

    const saved = getLastCreateData();
    expect(saved).not.toBeNull();
    expect(saved?.shareTokenHash).not.toBe(result.token);
    expect(saved?.shareTokenHash).toBe(
      createHash('sha256').update(result.token).digest('hex'),
    );
    expect(saved?.idUsers).toBeNull();
    expect(saved?.idTemplates).toBe(validTemplateId);
    expect(saved?.width).toBe(1200);
    expect(saved?.height).toBe(3600);

    const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
    const expiresMs = new Date(result.expiresAt).getTime();
    expect(expiresMs).toBeGreaterThanOrEqual(before + thirtyDaysMs - 1000);
    expect(expiresMs).toBeLessThanOrEqual(after + thirtyDaysMs + 1000);
  });

  it('records owner idUsers strictly from authenticated user token on logged-in upload', async () => {
    const png = makeValidPngBuffer(800, 2400);
    const filename = `test-share-${Date.now()}-2.png`;
    const fullPath = createTempUploadFile(filename, png);
    tempFiles.push(fullPath);

    const { prisma, getLastCreateData } = createMockPrisma([], [
      { id: validTemplateId, name: 'Strip Retro' },
    ]);
    const service = new GalleriesService(prisma);

    await service.createShare({
      relativePath: `uploads/galleries/${filename}`,
      absolutePath: fullPath,
      idTemplates: validTemplateId,
      user: authUser,
    });

    expect(getLastCreateData()?.idUsers).toBe(authUser.id);
  });

  it('returns metadata without file path and resolves raw file path for valid token', async () => {
    const png = makeValidPngBuffer(1080, 1920);
    const filename = `test-share-${Date.now()}-3.png`;
    const fullPath = createTempUploadFile(filename, png);
    tempFiles.push(fullPath);

    const { prisma } = createMockPrisma([], [
      { id: validTemplateId, name: 'Classic 4 Slot' },
    ]);
    const service = new GalleriesService(prisma);

    const created = await service.createShare({
      relativePath: `uploads/galleries/${filename}`,
      absolutePath: fullPath,
      idTemplates: validTemplateId,
      user: undefined,
    });

    const meta = await service.getSharedMetadata(created.token);
    expect(meta).toEqual({
      width: 1080,
      height: 1920,
      expiresAt: created.expiresAt,
      templateName: 'Classic 4 Slot',
      originalBytes: png.length,
      compressedBytes: null,
      compressedWidth: null,
      compressedHeight: null,
      hasCompressed: false,
      hasOriginal: true,
      originalPending: false,
    });
    expect('path' in meta).toBe(false);
    expect('shareTokenHash' in meta).toBe(false);

    const fileInfo = await service.getSharedFile(created.token);
    expect(fileInfo.absolutePath).toBe(fullPath);
    expect(fileInfo.size).toBe(png.length);
    expect(fileInfo.contentType).toBe('image/png');
    expect(fileInfo.filename).toBe('photobooth-hasil.png');
    expect(fileInfo.variant).toBe('original');
  });

  it('throws 404 for unknown or malformed tokens', async () => {
    const { prisma } = createMockPrisma();
    const service = new GalleriesService(prisma);

    await expect(
      service.getSharedMetadata('token-tidak-ada-1234567890123456'),
    ).rejects.toThrow(NotFoundException);
    await expect(service.getSharedMetadata('../etc/passwd')).rejects.toThrow(
      NotFoundException,
    );
    await expect(
      service.getSharedFile('token-tidak-ada-1234567890123456'),
    ).rejects.toThrow(NotFoundException);
  });

  it('throws 410 Gone for expired tokens on both metadata and file endpoints', async () => {
    const token = 'a'.repeat(43);
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const filename = `test-share-${Date.now()}-4.png`;
    const fullPath = createTempUploadFile(
      filename,
      makeValidPngBuffer(600, 1800),
    );
    tempFiles.push(fullPath);

    const expiredGallery = {
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      idUsers: null,
      idTemplates: null,
      path: `uploads/galleries/${filename}`,
      createdAt: new Date(Date.now() - 35 * 86400_000),
      updatedAt: new Date(Date.now() - 35 * 86400_000),
      shareTokenHash: tokenHash,
      shareExpiresAt: new Date(Date.now() - 1000),
      width: 600,
      height: 1800,
      isDeleted: false,
      deletedAt: null,
    } as unknown as Gallery;

    const { prisma } = createMockPrisma([expiredGallery]);
    const service = new GalleriesService(prisma);

    await expect(service.getSharedMetadata(token)).rejects.toThrow(
      GoneException,
    );
    await expect(service.getSharedFile(token)).rejects.toThrow(GoneException);
  });

  it('rejects non-PNG file bytes even when extension is .png', async () => {
    const fakeJpeg = Buffer.from([
      0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
      0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
      0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
    ]);
    const filename = `test-fake-${Date.now()}.png`;
    const fullPath = createTempUploadFile(filename, fakeJpeg);
    tempFiles.push(fullPath);

    const { prisma } = createMockPrisma();
    const service = new GalleriesService(prisma);

    await expect(
      service.createShare({
        relativePath: `uploads/galleries/${filename}`,
        absolutePath: fullPath,
        user: undefined,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects corrupted PNG header with zero dimensions', async () => {
    const badPng = makeValidPngBuffer(0, 1000);
    const filename = `test-zero-${Date.now()}.png`;
    const fullPath = createTempUploadFile(filename, badPng);
    tempFiles.push(fullPath);

    const { prisma } = createMockPrisma();
    const service = new GalleriesService(prisma);

    await expect(
      service.createShare({
        relativePath: `uploads/galleries/${filename}`,
        absolutePath: fullPath,
        user: undefined,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects upload when idTemplates does not exist in database', async () => {
    const png = makeValidPngBuffer(800, 1200);
    const filename = `test-notpl-${Date.now()}.png`;
    const fullPath = createTempUploadFile(filename, png);
    tempFiles.push(fullPath);

    const { prisma } = createMockPrisma([], []);
    const service = new GalleriesService(prisma);

    await expect(
      service.createShare({
        relativePath: `uploads/galleries/${filename}`,
        absolutePath: fullPath,
        idTemplates: '99999999-9999-4999-8999-999999999999',
        user: undefined,
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('rejects upload when the template was soft deleted', async () => {
    const png = makeValidPngBuffer(800, 1200);
    const filename = `test-deltpl-${Date.now()}.png`;
    const fullPath = createTempUploadFile(filename, png);
    tempFiles.push(fullPath);

    const { prisma, galleries } = createMockPrisma(
      [],
      [{ id: validTemplateId, name: 'Draft Terhapus', isDeleted: true }],
    );
    const service = new GalleriesService(prisma);

    await expect(
      service.createShare({
        relativePath: `uploads/galleries/${filename}`,
        absolutePath: fullPath,
        idTemplates: validTemplateId,
        user: undefined,
      }),
    ).rejects.toThrow(NotFoundException);
    expect(galleries).toHaveLength(0);
  });

  it('blocks path traversal on file download resolution', async () => {
    const token = 'b'.repeat(43);
    const tokenHash = createHash('sha256').update(token).digest('hex');

    const traversalRow = {
      id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
      idUsers: null,
      idTemplates: null,
      path: '../../.env',
      createdAt: new Date(),
      updatedAt: new Date(),
      shareTokenHash: tokenHash,
      shareExpiresAt: new Date(Date.now() + 86400_000),
      width: 100,
      height: 100,
      isDeleted: false,
      deletedAt: null,
    } as unknown as Gallery;

    const { prisma } = createMockPrisma([traversalRow]);
    const service = new GalleriesService(prisma);

    await expect(service.getSharedFile(token)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('creates compressed JPEG sibling under 5 MB while keeping original PNG bit-for-bit intact', async () => {
    const realPng = await sharp({
      create: {
        width: 900,
        height: 1600,
        channels: 4,
        background: { r: 47, g: 82, b: 62, alpha: 0.9 },
      },
    })
      .png()
      .toBuffer();
    const originalSha = createHash('sha256').update(realPng).digest('hex');

    const filename = `test-real-share-${Date.now()}.png`;
    const fullPath = createTempUploadFile(filename, realPng);
    tempFiles.push(fullPath);

    const { prisma } = createMockPrisma([], [
      { id: validTemplateId, name: 'Strip Kompres' },
    ]);
    const service = new GalleriesService(prisma);

    const created = await service.createShare({
      relativePath: `uploads/galleries/${filename}`,
      absolutePath: fullPath,
      idTemplates: validTemplateId,
      user: undefined,
    });

    expect(created.originalReady).toBe(true);
    expect(created.uploadSecret).toBeNull();

    const meta = await service.getSharedMetadata(created.token);
    expect(meta.hasCompressed).toBe(true);
    expect(meta.hasOriginal).toBe(true);
    expect(meta.originalPending).toBe(false);
    expect(meta.originalBytes).toBe(realPng.length);
    expect(meta.compressedBytes).not.toBeNull();
    expect(meta.compressedBytes!).toBeGreaterThan(0);
    expect(meta.compressedBytes!).toBeLessThanOrEqual(MAX_COMPRESSED_BYTES);
    expect(meta.compressedWidth).toBe(900);
    expect(meta.compressedHeight).toBe(1600);

    const afterOriginalSha = createHash('sha256')
      .update(fs.readFileSync(fullPath))
      .digest('hex');
    expect(afterOriginalSha).toBe(originalSha);

    const compressedFile = await service.getSharedFile(
      created.token,
      'compressed',
    );
    expect(compressedFile.variant).toBe('compressed');
    expect(compressedFile.contentType).toBe('image/jpeg');
    expect(compressedFile.filename).toBe('photobooth-hasil-kompres.jpg');
    expect(compressedFile.size).toBe(meta.compressedBytes);
    const jpegBytes = fs.readFileSync(compressedFile.absolutePath);
    expect(jpegBytes[0]).toBe(0xff);
    expect(jpegBytes[1]).toBe(0xd8);
    expect(jpegBytes[2]).toBe(0xff);

    const originalFile = await service.getSharedFile(created.token, 'original');
    expect(originalFile.variant).toBe('original');
    expect(originalFile.contentType).toBe('image/png');
    expect(originalFile.absolutePath).toBe(fullPath);
  });

  it('supports fast 2-stage JPEG-first share followed by one-time secret PNG original attachment', async () => {
    const baseImg = sharp({
      create: {
        width: 800,
        height: 1200,
        channels: 3,
        background: { r: 47, g: 82, b: 62 },
      },
    });
    const jpegBuf = await baseImg.clone().jpeg({ quality: 86 }).toBuffer();
    const pngBuf = await baseImg.clone().png().toBuffer();
    const expectedPngSha = createHash('sha256').update(pngBuf).digest('hex');

    const stem = `test-twostage-${Date.now()}`;
    const jpegName = `${stem}.compressed.jpg`;
    const jpegPath = createTempUploadFile(jpegName, jpegBuf);
    const tmpPngPath = createTempUploadFile(`${stem}-tmp.png`, pngBuf);
    tempFiles.push(jpegPath, tmpPngPath);

    const { prisma } = createMockPrisma([], [
      { id: validTemplateId, name: 'Strip Cepat' },
    ]);
    const service = new GalleriesService(prisma);

    const stageA = await service.createShare({
      relativePath: `uploads/galleries/${jpegName}`,
      absolutePath: jpegPath,
      mimeType: 'image/jpeg',
      idTemplates: validTemplateId,
      user: undefined,
    });

    expect(stageA.originalReady).toBe(false);
    expect(stageA.compressedBytes).toBe(jpegBuf.length);
    expect(stageA.uploadSecret).toBeTruthy();

    const metaBefore = await service.getSharedMetadata(stageA.token);
    expect(metaBefore.hasCompressed).toBe(true);
    expect(metaBefore.hasOriginal).toBe(false);
    expect(metaBefore.originalPending).toBe(true);
    expect(metaBefore.compressedBytes).toBe(jpegBuf.length);
    expect(metaBefore.originalBytes).toBeNull();

    const compressedBefore = await service.getSharedFile(
      stageA.token,
      'compressed',
    );
    expect(compressedBefore.contentType).toBe('image/jpeg');
    expect(compressedBefore.size).toBe(jpegBuf.length);
    await expect(
      service.getSharedFile(stageA.token, 'original'),
    ).rejects.toThrow(NotFoundException);

    const guard = new ShareOriginalUploadGuard(service);
    const makeOrigCtx = (secret?: string) =>
      ({
        switchToHttp: () => ({
          getRequest: () => ({
            params: { token: stageA.token },
            headers: secret ? { 'x-share-upload-secret': secret } : {},
          }),
        }),
      }) as unknown as Parameters<ShareOriginalUploadGuard['canActivate']>[0];

    expect(() => guard.canActivate(makeOrigCtx('wrong-secret'.repeat(4)))).toThrow(
      ForbiddenException,
    );
    expect(guard.canActivate(makeOrigCtx(stageA.uploadSecret!))).toBe(true);

    const attached = await service.attachOriginalPng({
      token: stageA.token,
      secret: stageA.uploadSecret!,
      absolutePath: tmpPngPath,
    });
    expect(attached).toEqual({
      width: 800,
      height: 1200,
      originalBytes: pngBuf.length,
    });

    // Secret is one-time only: replaying it must be rejected.
    expect(
      service.verifyPendingOriginalSecret(stageA.token, stageA.uploadSecret!),
    ).toBe(false);

    const metaAfter = await service.getSharedMetadata(stageA.token);
    expect(metaAfter.hasCompressed).toBe(true);
    expect(metaAfter.hasOriginal).toBe(true);
    expect(metaAfter.originalPending).toBe(false);
    expect(metaAfter.originalBytes).toBe(pngBuf.length);

    const origFile = await service.getSharedFile(stageA.token, 'original');
    expect(origFile.contentType).toBe('image/png');
    expect(
      createHash('sha256')
        .update(fs.readFileSync(origFile.absolutePath))
        .digest('hex'),
    ).toBe(expectedPngSha);
  });

  it('lazily generates compressed JPEG for pre-existing shared PNG without sibling file', async () => {
    const realPng = await sharp({
      create: {
        width: 600,
        height: 900,
        channels: 3,
        background: { r: 205, g: 105, b: 44 },
      },
    })
      .png()
      .toBuffer();

    const token = 'c'.repeat(43);
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const filename = `test-legacy-${Date.now()}.png`;
    const fullPath = createTempUploadFile(filename, realPng);
    tempFiles.push(fullPath);

    const legacyRow = {
      id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
      idUsers: null,
      idTemplates: null,
      path: `uploads/galleries/${filename}`,
      createdAt: new Date(),
      updatedAt: new Date(),
      shareTokenHash: tokenHash,
      shareExpiresAt: new Date(Date.now() + 86400_000),
      width: 600,
      height: 900,
      isDeleted: false,
      deletedAt: null,
    } as unknown as Gallery;

    const { prisma } = createMockPrisma([legacyRow]);
    const service = new GalleriesService(prisma);

    const compressedPath = getCompressedSiblingPath(fullPath);
    expect(fs.existsSync(compressedPath)).toBe(false);

    const file = await service.getSharedFile(token, 'compressed');
    expect(file.variant).toBe('compressed');
    expect(file.contentType).toBe('image/jpeg');
    expect(fs.existsSync(compressedPath)).toBe(true);
  });

  it('rejects invalid variant query value on controller file endpoint', async () => {
    const { prisma } = createMockPrisma();
    const service = new GalleriesService(prisma);
    const controller = new GalleriesController(service);
    const fakeRes = { setHeader: vi.fn() } as unknown as Parameters<
      GalleriesController['getSharedFile']
    >[3];

    await expect(
      controller.getSharedFile('a'.repeat(43), undefined, '../bad', fakeRes),
    ).rejects.toThrow(BadRequestException);
  });
});

describe('GalleriesService soft delete', () => {
  const ownerId = '22222222-2222-4222-8222-222222222222';
  const otherUserId = '33333333-3333-4333-8333-333333333333';

  function makeGalleryRow(overrides: Partial<Gallery> = {}): Gallery {
    return {
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      idUsers: ownerId,
      idTemplates: null,
      path: 'uploads/galleries/sample.png',
      createdAt: new Date('2026-12-01T00:00:00Z'),
      updatedAt: new Date('2026-12-01T00:00:00Z'),
      shareTokenHash: null,
      shareExpiresAt: null,
      width: 600,
      height: 1800,
      isDeleted: false,
      deletedAt: null,
      ...overrides,
    };
  }

  it('marks gallery as soft deleted with deletedAt and keeps original and compressed files on disk', async () => {
    const filename = `test-soft-delete-${Date.now()}.png`;
    const originalPath = createTempUploadFile(
      filename,
      makeValidPngBuffer(600, 1800),
    );
    const compressedPath = getCompressedSiblingPath(originalPath);
    fs.writeFileSync(compressedPath, Buffer.from([0xff, 0xd8, 0xff, 0xd9]));
    tempFiles.push(originalPath);

    const row = makeGalleryRow({ path: `uploads/galleries/${filename}` });
    const { prisma, galleries } = createMockPrisma([row]);
    const service = new GalleriesService(prisma);

    const before = Date.now();
    const removed = await service.remove(row.id, ownerId);
    const after = Date.now();

    expect(removed.isDeleted).toBe(true);
    expect(removed.deletedAt).toBeInstanceOf(Date);
    expect(removed.deletedAt!.getTime()).toBeGreaterThanOrEqual(before);
    expect(removed.deletedAt!.getTime()).toBeLessThanOrEqual(after);
    expect(galleries).toHaveLength(1);
    expect(galleries[0]?.isDeleted).toBe(true);
    expect(fs.existsSync(originalPath)).toBe(true);
    expect(fs.existsSync(compressedPath)).toBe(true);
  });

  it('returns only non-deleted galleries owned by the user in findAll', async () => {
    const activeOwned = makeGalleryRow({
      id: '11111111-1111-4111-8111-111111111111',
      idUsers: ownerId,
      isDeleted: false,
    });
    const deletedOwned = makeGalleryRow({
      id: '22222222-2222-4222-8222-222222222222',
      idUsers: ownerId,
      isDeleted: true,
      deletedAt: new Date(),
    });
    const activeOther = makeGalleryRow({
      id: '33333333-3333-4333-8333-333333333333',
      idUsers: otherUserId,
      isDeleted: false,
    });

    const { prisma } = createMockPrisma([
      activeOwned,
      deletedOwned,
      activeOther,
    ]);
    const service = new GalleriesService(prisma);

    const result = await service.findAll(ownerId);
    expect(result).toEqual([activeOwned]);
  });

  it('throws NotFoundException on findOne, update, and remove for soft-deleted galleries', async () => {
    const deletedRow = makeGalleryRow({
      isDeleted: true,
      deletedAt: new Date(),
    });
    const { prisma } = createMockPrisma([deletedRow]);
    const service = new GalleriesService(prisma);

    await expect(service.findOne(deletedRow.id, ownerId)).rejects.toThrow(
      NotFoundException,
    );
    await expect(
      service.update(deletedRow.id, { path: 'uploads/galleries/new.png' }, ownerId),
    ).rejects.toThrow(NotFoundException);
    await expect(service.remove(deletedRow.id, ownerId)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('throws NotFoundException for share metadata and file when shared gallery is soft-deleted', async () => {
    const token = 'd'.repeat(43);
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const filename = `test-soft-share-${Date.now()}.png`;
    const fullPath = createTempUploadFile(
      filename,
      makeValidPngBuffer(600, 1800),
    );
    tempFiles.push(fullPath);

    const deletedShared = makeGalleryRow({
      idUsers: null,
      path: `uploads/galleries/${filename}`,
      shareTokenHash: tokenHash,
      shareExpiresAt: new Date(Date.now() + 86400_000),
      isDeleted: true,
      deletedAt: new Date(),
    });
    const { prisma } = createMockPrisma([deletedShared]);
    const service = new GalleriesService(prisma);

    await expect(service.getSharedMetadata(token)).rejects.toThrow(
      NotFoundException,
    );
    await expect(service.getSharedFile(token)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('throws ForbiddenException when another user tries to remove an active gallery', async () => {
    const row = makeGalleryRow({ idUsers: ownerId, isDeleted: false });
    const { prisma } = createMockPrisma([row]);
    const service = new GalleriesService(prisma);

    await expect(service.remove(row.id, otherUserId)).rejects.toThrow(
      ForbiddenException,
    );
  });
});

describe('ShareRateLimitGuard', () => {
  function makeContext(ip: string, headers: Record<string, string> = {}) {
    return {
      switchToHttp: () => ({
        getRequest: () => ({
          ip,
          headers,
          socket: { remoteAddress: ip },
        }),
      }),
    } as unknown as Parameters<ShareRateLimitGuard['canActivate']>[0];
  }

  it('allows up to 20 uploads per hour per IP and rejects the 21st with 429', () => {
    let now = 1_700_000_000_000;
    const guard = new ShareRateLimitGuard(() => now);
    const ctxIpA = makeContext('203.0.113.10');
    const ctxIpB = makeContext('203.0.113.11');

    for (let i = 0; i < 20; i++) {
      expect(guard.canActivate(ctxIpA)).toBe(true);
    }

    let thrown: unknown;
    try {
      guard.canActivate(ctxIpA);
    } catch (err) {
      thrown = err;
    }
    expect(thrown).toBeInstanceOf(HttpException);
    expect((thrown as HttpException).getStatus()).toBe(
      HttpStatus.TOO_MANY_REQUESTS,
    );

    expect(guard.canActivate(ctxIpB)).toBe(true);

    now += 60 * 60 * 1000 + 1;
    expect(guard.canActivate(ctxIpA)).toBe(true);
  });

  it('ignores spoofed proxy headers from non-loopback peers but honors Cloudflare header from loopback tunnel', () => {
    const guard = new ShareRateLimitGuard();

    for (let i = 0; i < 20; i++) {
      expect(
        guard.canActivate(
          makeContext('198.51.100.5', {
            'cf-connecting-ip': `198.51.100.${i + 10}`,
          }),
        ),
      ).toBe(true);
    }
    expect(() =>
      guard.canActivate(
        makeContext('198.51.100.5', { 'cf-connecting-ip': '198.51.100.99' }),
      ),
    ).toThrow(HttpException);

    for (let i = 0; i < 20; i++) {
      expect(
        guard.canActivate(
          makeContext('127.0.0.1', { 'cf-connecting-ip': '192.0.2.1' }),
        ),
      ).toBe(true);
    }
    expect(() =>
      guard.canActivate(
        makeContext('127.0.0.1', { 'cf-connecting-ip': '192.0.2.1' }),
      ),
    ).toThrow(HttpException);
    expect(
      guard.canActivate(
        makeContext('127.0.0.1', { 'cf-connecting-ip': '192.0.2.2' }),
      ),
    ).toBe(true);
  });
});
