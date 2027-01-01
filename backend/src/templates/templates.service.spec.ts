import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import * as fs from 'fs';
import { join } from 'path';
import { describe, expect, it, vi } from 'vitest';
import { ROLE } from '../auth/constants/roles.constant.js';
import type { AuthUser } from '../auth/strategies/jwt.strategy.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { TemplatesService, type TemplateRecord } from './templates.service.js';

type TemplateOverrides = Omit<
  Partial<TemplateRecord>,
  'name' | 'status' | 'accessLevel'
> & {
  name?: string | null;
  status?: string;
  accessLevel?: string;
};

function makeTemplate(overrides: TemplateOverrides = {}): TemplateRecord {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Classic Strip',
    description: '3 slot strip',
    backgroundUrl: 'uploads/templates/sample.png',
    slot: 1,
    slotConfigs: [
      { slotIndex: 1, shape: 'rect', x: 10, y: 20, width: 100, height: 100 },
    ],
    createdAt: new Date('2026-12-08T00:00:00Z'),
    updatedAt: new Date('2026-12-08T00:00:00Z'),
    status: 'published',
    accessLevel: 'guest',
    ownerId: null,
    isOverlay: true,
    isDeleted: false,
    deletedAt: null,
    ...overrides,
  } as unknown as TemplateRecord;
}

function createMockPrisma(rows: TemplateRecord[] = []) {
  const store = [...rows];
  let lastWhereArg: unknown = null;
  let lastCreateData: Record<string, unknown> | null = null;
  let lastUpdateData: Record<string, unknown> | null = null;

  const makeQuery = (filtered: TemplateRecord[]) => ({
    orderBy: vi.fn().mockReturnValue({
      all: vi.fn().mockImplementation(async () => [...filtered]),
    }),
    all: vi.fn().mockImplementation(async () => [...filtered]),
    first: vi.fn().mockImplementation(async () => filtered[0] ?? null),
    update: vi.fn().mockImplementation(async (data: Record<string, unknown>) => {
      lastUpdateData = data;
      const target = filtered[0];
      if (!target) return null;
      Object.assign(target, data);
      return { ...target };
    }),
    delete: vi.fn().mockImplementation(async () => {
      const target = filtered[0];
      if (!target) return null;
      const idx = store.findIndex((item) => item.id === target.id);
      if (idx >= 0) store.splice(idx, 1);
      return { ...target };
    }),
  });

  // Minimal evaluator for Prisma 8 lambda predicates `t.field.eq(v)` + `and`/`or`
  const evalExpr = (expr: unknown, row: TemplateRecord): boolean => {
    if (!expr || typeof expr !== 'object') return true;
    const node = expr as Record<string, unknown>;
    if (node.kind === 'and' && Array.isArray(node.exprs)) {
      return node.exprs.every((child) => evalExpr(child, row));
    }
    if (node.kind === 'or' && Array.isArray(node.exprs)) {
      return node.exprs.some((child) => evalExpr(child, row));
    }
    if (node.kind === 'eq' && typeof node.field === 'string') {
      return (row as Record<string, unknown>)[node.field] === node.value;
    }
    return true;
  };

  const makeProxy = () =>
    new Proxy(
      {},
      {
        get(_target, prop: string) {
          return {
            eq: (value: unknown) => ({ kind: 'eq', field: prop, value }),
          };
        },
      },
    );

  const filterStore = (cond: unknown): TemplateRecord[] => {
    lastWhereArg = cond;
    if (typeof cond === 'function') {
      const expr = (cond as (t: unknown) => unknown)(makeProxy());
      return store.filter((row) => evalExpr(expr, row));
    }
    if (cond && typeof cond === 'object') {
      const entries = Object.entries(cond as Record<string, unknown>);
      return store.filter((row) =>
        entries.every(
          ([k, v]) => (row as Record<string, unknown>)[k] === v,
        ),
      );
    }
    return [...store];
  };

  const templatesModel = {
    all: vi.fn().mockImplementation(async () => [...store]),
    orderBy: vi.fn().mockReturnValue({
      all: vi.fn().mockImplementation(async () => [...store]),
    }),
    where: vi.fn().mockImplementation((cond: unknown) => makeQuery(filterStore(cond))),
    whereUnique: vi.fn().mockImplementation((cond: Record<string, unknown>) =>
      makeQuery(filterStore(cond)),
    ),
    create: vi.fn().mockImplementation(async (data: Record<string, unknown>) => {
      lastCreateData = data;
      const created = makeTemplate({
        id: '99999999-9999-4999-8999-999999999999',
        ...(data as Partial<TemplateRecord>),
      });
      store.push(created);
      return { ...created };
    }),
  };

  const prisma = {
    db: {
      orm: {
        public: {
          Templates: templatesModel,
        },
      },
    },
  } as unknown as PrismaService;

  return {
    prisma,
    templatesModel,
    store,
    getLastWhereArg: () => lastWhereArg,
    getLastCreateData: () => lastCreateData,
    getLastUpdateData: () => lastUpdateData,
  };
}

const adminA: AuthUser = { id: 'admin-a-uuid', role: ROLE.ADMIN };
const adminB: AuthUser = { id: 'admin-b-uuid', role: ROLE.ADMIN };
const normalUser: AuthUser = { id: 'user-1-uuid', role: ROLE.USER };
const superAdmin: AuthUser = { id: 'super-1-uuid', role: ROLE.SUPER_ADMIN };

const guestPublished = makeTemplate({
  id: '00000000-0000-4000-8000-000000000001',
  name: 'Guest Frame',
  status: 'published',
  accessLevel: 'guest',
  ownerId: null,
});
const memberPublished = makeTemplate({
  id: '00000000-0000-4000-8000-000000000002',
  name: 'Member Frame',
  status: 'published',
  accessLevel: 'user',
  ownerId: null,
});
const adminADraft = makeTemplate({
  id: '00000000-0000-4000-8000-000000000003',
  name: 'Admin A Draft',
  status: 'draft',
  accessLevel: 'user',
  ownerId: adminA.id,
});
const adminBDraft = makeTemplate({
  id: '00000000-0000-4000-8000-000000000004',
  name: 'Admin B Draft',
  status: 'draft',
  accessLevel: 'user',
  ownerId: adminB.id,
});
const disabledTemplate = makeTemplate({
  id: '00000000-0000-4000-8000-000000000005',
  name: 'Disabled Frame',
  status: 'disabled',
  accessLevel: 'guest',
  ownerId: null,
});

const allFixtures = [
  guestPublished,
  memberPublished,
  adminADraft,
  adminBDraft,
  disabledTemplate,
];

describe('TemplatesService', () => {
  it('guest only receives published templates with accessLevel = guest', async () => {
    const { prisma } = createMockPrisma(allFixtures);
    const service = new TemplatesService(prisma);

    const list = await service.findPublic(undefined);

    expect(list.map((t) => t.id)).toEqual([guestPublished.id]);
  });

  it('logged-in user receives all published templates and no drafts from others', async () => {
    const { prisma } = createMockPrisma(allFixtures);
    const service = new TemplatesService(prisma);

    const list = await service.findPublic(normalUser);

    expect(list.map((t) => t.id)).toEqual([
      guestPublished.id,
      memberPublished.id,
    ]);
  });

  it('admin receives all published templates plus own draft, not another admin draft', async () => {
    const { prisma } = createMockPrisma(allFixtures);
    const service = new TemplatesService(prisma);

    const list = await service.findPublic(adminA);

    expect(list.map((t) => t.id)).toEqual([
      guestPublished.id,
      memberPublished.id,
      adminADraft.id,
    ]);
  });

  it('returns 404 (not 403) when template is not visible to caller', async () => {
    const { prisma } = createMockPrisma(allFixtures);
    const service = new TemplatesService(prisma);

    await expect(
      service.findOneVisible(memberPublished.id, undefined),
    ).rejects.toThrow(NotFoundException);
    await expect(
      service.findOneVisible(adminADraft.id, normalUser),
    ).rejects.toThrow(NotFoundException);
    await expect(
      service.findOneVisible(adminBDraft.id, adminA),
    ).rejects.toThrow(NotFoundException);
    await expect(
      service.findOneVisible(disabledTemplate.id, normalUser),
    ).rejects.toThrow(NotFoundException);

    const own = await service.findOneVisible(adminADraft.id, adminA);
    expect(own.id).toBe(adminADraft.id);
  });

  it('admin create forces ownerId = self, status = draft, accessLevel = user even if body sends published/guest', async () => {
    const { prisma, getLastCreateData } = createMockPrisma();
    const service = new TemplatesService(prisma);

    const created = await service.create(
      {
        name: 'Draft Baru',
        description: 'Tes admin',
        slot: 1,
        isOverlay: true,
        slotConfigs: [
          { slotIndex: 1, shape: 'rect', x: 0, y: 0, width: 100, height: 100 },
        ],
        status: 'published',
        accessLevel: 'guest',
      },
      adminA,
      'uploads/templates/a.png',
    );

    expect(created.ownerId).toBe(adminA.id);
    expect(created.status).toBe('draft');
    expect(created.accessLevel).toBe('user');
    expect(created.isOverlay).toBe(true);
    expect(getLastCreateData()?.ownerId).toBe(adminA.id);
  });

  it('super admin create allows setting status and accessLevel with null ownerId', async () => {
    const { prisma } = createMockPrisma();
    const service = new TemplatesService(prisma);

    const created = await service.create(
      {
        name: 'Resmi Guest',
        slot: 1,
        isOverlay: false,
        slotConfigs: [
          { slotIndex: 1, shape: 'rect', x: 0, y: 0, width: 100, height: 100 },
        ],
        status: 'published',
        accessLevel: 'guest',
      },
      superAdmin,
      'uploads/templates/official.png',
    );

    expect(created.ownerId).toBeNull();
    expect(created.status).toBe('published');
    expect(created.accessLevel).toBe('guest');
  });

  it('rejects create when slotConfigs length does not match slot count', async () => {
    const { prisma } = createMockPrisma();
    const service = new TemplatesService(prisma);

    await expect(
      service.create(
        {
          name: 'Salah Slot',
          slot: 2,
          isOverlay: false,
          slotConfigs: [
            { slotIndex: 1, shape: 'rect', x: 0, y: 0, width: 50, height: 50 },
          ],
        },
        adminA,
        'uploads/templates/bad.png',
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('admin cannot update another admin template, and status/accessLevel updates on own template are ignored', async () => {
    const { prisma } = createMockPrisma([
      makeTemplate(adminADraft),
      makeTemplate(adminBDraft),
    ]);
    const service = new TemplatesService(prisma);

    await expect(
      service.update(adminBDraft.id, { name: 'Hack' }, adminA),
    ).rejects.toThrow(ForbiddenException);

    const updated = await service.update(
      adminADraft.id,
      { name: 'Rename Own', status: 'published', accessLevel: 'guest' },
      adminA,
    );
    expect(updated.name).toBe('Rename Own');
    expect(updated.status).toBe('draft');
    expect(updated.accessLevel).toBe('user');
  });

  it('super admin can publish and change accessLevel on own template (null ownerId)', async () => {
    const ownDraft = makeTemplate({
      id: '00000000-0000-4000-8000-000000000006',
      name: 'Resmi Draft',
      status: 'draft',
      accessLevel: 'user',
      ownerId: null,
    });
    const { prisma } = createMockPrisma([ownDraft]);
    const service = new TemplatesService(prisma);

    const published = await service.update(
      ownDraft.id,
      { status: 'published', accessLevel: 'guest' },
      superAdmin,
    );
    expect(published.status).toBe('published');
    expect(published.accessLevel).toBe('guest');
  });

  it('super admin can publish an admin template and users can then see it', async () => {
    const { prisma } = createMockPrisma([makeTemplate(adminADraft)]);
    const service = new TemplatesService(prisma);

    expect(await service.findPublic(normalUser)).toEqual([]);

    const published = await service.update(
      adminADraft.id,
      { status: 'published' },
      superAdmin,
    );
    expect(published.status).toBe('published');
    expect(published.ownerId).toBe(adminA.id);

    const visible = await service.findPublic(normalUser);
    expect(visible.map((t) => t.id)).toEqual([adminADraft.id]);
  });

  it('super admin can disable a published admin template and users no longer see it', async () => {
    const { prisma } = createMockPrisma([
      makeTemplate({ ...adminADraft, status: 'published' }),
    ]);
    const service = new TemplatesService(prisma);

    const disabled = await service.update(
      adminADraft.id,
      { status: 'disabled' },
      superAdmin,
    );
    expect(disabled.status).toBe('disabled');
    expect(await service.findPublic(normalUser)).toEqual([]);
  });

  it('admin soft deletes own draft: row and background file stay, only isDeleted/deletedAt change', async () => {
    const filename = `test-soft-delete-${Date.now()}.png`;
    const dir = join(process.cwd(), 'uploads', 'templates');
    fs.mkdirSync(dir, { recursive: true });
    const fullPath = join(dir, filename);
    fs.writeFileSync(fullPath, 'dummy');

    try {
      const { prisma, store } = createMockPrisma([
        makeTemplate({
          ...adminADraft,
          backgroundUrl: `uploads/templates/${filename}`,
        }),
      ]);
      const service = new TemplatesService(prisma);

      const result = await service.remove(adminADraft.id, adminA);

      expect(result.message).toContain(adminADraft.id);
      expect(store).toHaveLength(1);
      expect(store[0].isDeleted).toBe(true);
      expect(store[0].deletedAt).toBeInstanceOf(Date);
      expect(fs.existsSync(fullPath)).toBe(true);
    } finally {
      fs.rmSync(fullPath, { force: true });
    }
  });

  it('admin cannot delete another admin draft or own published template', async () => {
    const adminAPublished = makeTemplate({
      id: '00000000-0000-4000-8000-000000000009',
      ownerId: adminA.id,
      status: 'published',
    });
    const { prisma, store } = createMockPrisma([
      adminAPublished,
      makeTemplate(adminBDraft),
    ]);
    const service = new TemplatesService(prisma);

    await expect(service.remove(adminBDraft.id, adminA)).rejects.toThrow(
      ForbiddenException,
    );
    await expect(service.remove(adminAPublished.id, adminA)).rejects.toThrow(
      ForbiddenException,
    );
    expect(store.every((row) => row.isDeleted === false)).toBe(true);
  });

  it('super admin cannot delete published or disabled templates and is told to disable instead', async () => {
    const { prisma, store } = createMockPrisma([
      makeTemplate(memberPublished),
      makeTemplate(disabledTemplate),
    ]);
    const service = new TemplatesService(prisma);

    const publishedError = await service
      .remove(memberPublished.id, superAdmin)
      .catch((err: unknown) => err);
    expect(publishedError).toBeInstanceOf(ForbiddenException);
    expect((publishedError as Error).message).toContain('disabled');

    await expect(
      service.remove(disabledTemplate.id, superAdmin),
    ).rejects.toThrow(ForbiddenException);
    expect(store.every((row) => row.isDeleted === false)).toBe(true);
  });

  it('super admin can soft delete a draft owned by any admin', async () => {
    const { prisma, store } = createMockPrisma([makeTemplate(adminBDraft)]);
    const service = new TemplatesService(prisma);

    const result = await service.remove(adminBDraft.id, superAdmin);

    expect(result.message).toContain(adminBDraft.id);
    expect(store).toHaveLength(1);
    expect(store[0].isDeleted).toBe(true);
  });

  it('soft-deleted templates are hidden from every list', async () => {
    const deletedDraft = makeTemplate({
      id: '00000000-0000-4000-8000-000000000006',
      name: 'Draft Terhapus',
      status: 'draft',
      accessLevel: 'user',
      ownerId: adminA.id,
      isDeleted: true,
      deletedAt: new Date('2026-12-20T00:00:00Z'),
    });
    const deletedGuest = makeTemplate({
      id: '00000000-0000-4000-8000-000000000007',
      name: 'Guest Terhapus',
      status: 'published',
      accessLevel: 'guest',
      isDeleted: true,
      deletedAt: new Date('2026-12-20T00:00:00Z'),
    });
    const { prisma } = createMockPrisma([
      ...allFixtures.map((row) => makeTemplate(row)),
      deletedDraft,
      deletedGuest,
    ]);
    const service = new TemplatesService(prisma);

    const guestList = await service.findPublic(undefined);
    const adminList = await service.findPublic(adminA);
    const mine = await service.findMine(adminA);
    const manage = await service.findManage();

    const hiddenIds = [deletedDraft.id, deletedGuest.id];
    for (const list of [guestList, adminList, mine, manage]) {
      expect(list.some((t) => hiddenIds.includes(t.id))).toBe(false);
    }
    expect(guestList.map((t) => t.id)).toEqual([guestPublished.id]);
    expect(mine.map((t) => t.id)).toEqual([adminADraft.id]);
    expect(manage).toHaveLength(allFixtures.length);
  });

  it('soft-deleted template returns 404 on detail, update and a second delete', async () => {
    const { prisma } = createMockPrisma([makeTemplate(adminADraft)]);
    const service = new TemplatesService(prisma);

    await service.remove(adminADraft.id, adminA);

    await expect(
      service.findOneVisible(adminADraft.id, adminA),
    ).rejects.toThrow(NotFoundException);
    await expect(
      service.findOneVisible(adminADraft.id, superAdmin),
    ).rejects.toThrow(NotFoundException);
    await expect(
      service.update(adminADraft.id, { name: 'Hidup Lagi' }, adminA),
    ).rejects.toThrow(NotFoundException);
    await expect(
      service.update(adminADraft.id, { status: 'published' }, superAdmin),
    ).rejects.toThrow(NotFoundException);
    await expect(service.remove(adminADraft.id, adminA)).rejects.toThrow(
      NotFoundException,
    );
    await expect(service.remove(adminADraft.id, superAdmin)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('rejects path traversal, empty backgroundUrl, and spoofed uploads/ paths from client body', async () => {
    const { prisma } = createMockPrisma([makeTemplate(adminADraft)]);
    const service = new TemplatesService(prisma);
    const baseDto = {
      name: 'Unsafe',
      slot: 1,
      slotConfigs: [
        { slotIndex: 1, shape: 'rect', x: 0, y: 0, width: 50, height: 50 },
      ],
    };

    await expect(
      service.create(
        { ...baseDto, backgroundUrl: 'uploads/templates/../../.env' },
        adminA,
      ),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.create(
        { ...baseDto, backgroundUrl: 'uploads/templates/victim.png' },
        adminA,
      ),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.create({ ...baseDto, backgroundUrl: '   ' }, adminA),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.update(
        adminADraft.id,
        { backgroundUrl: 'uploads/templates/other-template.png' },
        adminA,
      ),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.update(adminADraft.id, { backgroundUrl: '   ' }, adminA),
    ).rejects.toThrow(BadRequestException);

    // Unchanged own backgroundUrl on PATCH stays allowed
    const unchanged = await service.update(
      adminADraft.id,
      { backgroundUrl: adminADraft.backgroundUrl ?? undefined },
      adminA,
    );
    expect(unchanged.backgroundUrl).toBe(adminADraft.backgroundUrl);
  });
});
