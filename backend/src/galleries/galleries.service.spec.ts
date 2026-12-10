import {
  BadRequestException,
  GoneException,
  HttpException,
  HttpStatus,
  NotFoundException,
} from '@nestjs/common';
import { createHash } from 'crypto';
import * as fs from 'fs';
import { join } from 'path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ROLE } from '../auth/constants/roles.constant.js';
import type { AuthUser } from '../auth/strategies/jwt.strategy.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { ShareRateLimitGuard } from './galleries.controller.js';
import { GalleriesService, type Gallery } from './galleries.service.js';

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
  initialTemplates: Array<{ id: string; name: string | null }> = [],
) {
  const galleries = [...initialGalleries];
  const templates = [...initialTemplates];
  let lastCreateData: Record<string, unknown> | null = null;

  const makeQuery = <T extends Record<string, unknown>>(filtered: T[]) => ({
    first: vi.fn().mockImplementation(async () => filtered[0] ?? null),
    all: vi.fn().mockImplementation(async () => [...filtered]),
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
    if (filePath && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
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
    });
    expect('path' in meta).toBe(false);
    expect('shareTokenHash' in meta).toBe(false);

    const fileInfo = await service.getSharedFile(created.token);
    expect(fileInfo.absolutePath).toBe(fullPath);
    expect(fileInfo.size).toBe(png.length);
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
    } as unknown as Gallery;

    const { prisma } = createMockPrisma([traversalRow]);
    const service = new GalleriesService(prisma);

    await expect(service.getSharedFile(token)).rejects.toThrow(
      NotFoundException,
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
