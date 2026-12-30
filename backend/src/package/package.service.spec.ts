import { NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import { PackageService } from './package.service.js';
import { StatusData } from './dto/create-package.dto.js';

type PackageRow = Record<string, unknown> & { id: string };

function createMockPrisma(rows: PackageRow[] = []) {
  const store = rows.map((row) => ({ ...row }));

  const query = (filter: Record<string, unknown>) => {
    const filtered = () =>
      store.filter((row) =>
        Object.entries(filter).every(([key, value]) => row[key] === value),
      );

    return {
      all: vi.fn(async () => filtered().map((row) => ({ ...row }))),
      first: vi.fn(async () => {
        const target = filtered()[0];
        return target ? { ...target } : null;
      }),
      update: vi.fn(async (data: Record<string, unknown>) => {
        const target = filtered()[0];
        if (!target) return null;
        Object.assign(target, data);
        return { ...target };
      }),
      delete: vi.fn(async () => {
        const target = filtered()[0];
        if (!target) return null;
        store.splice(store.indexOf(target), 1);
        return { ...target };
      }),
    };
  };

  const Package = {
    all: vi.fn(async () => store.map((row) => ({ ...row }))),
    where: vi.fn((filter: Record<string, unknown>) => query(filter)),
    whereUnique: vi.fn((filter: Record<string, unknown>) => query(filter)),
    create: vi.fn(async (data: Record<string, unknown>) => {
      const row: PackageRow = {
        id: `00000000-0000-4000-8000-00000000000${store.length + 1}`,
        status: 'AKTIF',
        populer: false,
        ikon: 'kamera',
        fitur: [],
        ...data,
      };
      store.push(row);
      return { ...row };
    }),
  };

  const prisma = {
    db: { orm: { public: { Package } } },
  } as unknown as PrismaService;

  return { prisma, store, Package };
}

const paketKafe: PackageRow = {
  id: '00000000-0000-4000-8000-000000000001',
  name: 'Paket Kafe & Toko',
  status: 'AKTIF',
  harga: 750000,
  fitur: ['1 akun Admin'],
};

const paketEvent: PackageRow = {
  id: '00000000-0000-4000-8000-000000000002',
  name: 'Paket Event Organizer',
  status: 'NON_AKTIF',
  harga: 1500000,
  fitur: [],
};

describe('PackageService', () => {
  it('public list only returns AKTIF packages', async () => {
    const { prisma } = createMockPrisma([paketKafe, paketEvent]);
    const service = new PackageService(prisma);

    const result = await service.findPublic();

    expect(result.data.map((pkg) => pkg.id)).toEqual([paketKafe.id]);
    expect(result.message).toBe('Data paket aktif berhasil diambil');
  });

  it('public list returns an empty message when no package is active', async () => {
    const { prisma } = createMockPrisma([paketEvent]);
    const service = new PackageService(prisma);

    const result = await service.findPublic();

    expect(result.data).toEqual([]);
    expect(result.message).toBe('Tidak ada paket aktif');
  });

  it('manage list returns every package including NON_AKTIF', async () => {
    const { prisma } = createMockPrisma([paketKafe, paketEvent]);
    const service = new PackageService(prisma);

    const result = await service.findAll();

    expect(result.data.map((pkg) => pkg.id)).toEqual([
      paketKafe.id,
      paketEvent.id,
    ]);
  });

  it('create stores label, ikon and fitur', async () => {
    const { prisma, Package } = createMockPrisma();
    const service = new PackageService(prisma);

    const created = await service.create({
      name: 'Paket Wedding Organizer',
      harga: 2500000,
      label: 'Untuk WO & Venue',
      ikon: 'berdua',
      fitur: ['Template custom tema pernikahan', 'Cetak tanpa batas'],
    });

    expect(Package.create).toHaveBeenCalledTimes(1);
    expect(created.label).toBe('Untuk WO & Venue');
    expect(created.ikon).toBe('berdua');
    expect(created.fitur).toEqual([
      'Template custom tema pernikahan',
      'Cetak tanpa batas',
    ]);
  });

  it('findOne throws 404 for an unknown id', async () => {
    const { prisma } = createMockPrisma([paketKafe]);
    const service = new PackageService(prisma);

    await expect(
      service.findOne('00000000-0000-4000-8000-000000000099'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('deactivating a package hides it from the public list', async () => {
    const { prisma, store } = createMockPrisma([paketKafe]);
    const service = new PackageService(prisma);

    await service.update(paketKafe.id, { status: StatusData.NON_AKTIF });
    const result = await service.findPublic();

    expect(store[0].status).toBe('NON_AKTIF');
    expect(result.data).toEqual([]);
  });

  it('update throws 404 for an unknown id', async () => {
    const { prisma } = createMockPrisma([paketKafe]);
    const service = new PackageService(prisma);

    await expect(
      service.update('00000000-0000-4000-8000-000000000099', {
        harga: 100,
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
