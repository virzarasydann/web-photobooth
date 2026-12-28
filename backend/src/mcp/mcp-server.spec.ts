import { Controller, Get, type INestApplication } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { Test } from '@nestjs/testing';
import {
  Client,
  StreamableHTTPClientTransport,
} from '@modelcontextprotocol/client';
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { CHAT_TOOL_WHITELIST } from '../ai/ai.constants.js';
import { McpClientService } from '../ai/mcp-client.service.js';
import { ROLE } from '../auth/constants/roles.constant.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { JwtStrategy } from '../auth/strategies/jwt.strategy.js';
import { GalleriesService } from '../galleries/galleries.service.js';
import { PackageService } from '../package/package.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { TemplatesService } from '../templates/templates.service.js';
import { MCP_TOOL } from './mcp-access.js';
import { McpServerModule } from './mcp-server.module.js';

const TEST_SECRET = 'rahasia-khusus-test-mcp';
const UUID = '0b9f3c1e-2d4a-4c5b-9e6f-7a8b9c0d1e2f';

const PUBLIC_TOOLS = [
  MCP_TOOL.LIST_PACKAGES,
  MCP_TOOL.LIST_ACTIVE_PACKAGES,
  MCP_TOOL.GET_PACKAGE,
  MCP_TOOL.LIST_PUBLIC_TEMPLATES,
  MCP_TOOL.GET_TEMPLATE,
];
const GALLERY_TOOLS = [
  MCP_TOOL.LIST_MY_GALLERIES,
  MCP_TOOL.GET_MY_GALLERY,
  MCP_TOOL.DELETE_MY_GALLERY,
];
const ADMIN_TOOLS = [
  MCP_TOOL.LIST_MY_TEMPLATES,
  MCP_TOOL.CREATE_TEMPLATE,
  MCP_TOOL.UPDATE_TEMPLATE,
  MCP_TOOL.DELETE_TEMPLATE,
];

// Endpoint REST biasa, untuk memastikan pengecualian 'mcp' di JwtAuthGuard
// tidak ikut membuka endpoint lain.
@Controller('rahasia')
class SecretController {
  @Get()
  get() {
    return { ok: true };
  }
}

const packageService = {
  findAll: vi.fn(),
  findActive: vi.fn(),
  findOne: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
};
const templatesService = {
  findPublic: vi.fn(),
  findOneVisible: vi.fn(),
  findMine: vi.fn(),
  findManage: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
};
const galleriesService = {
  findAll: vi.fn(),
  findOne: vi.fn(),
  remove: vi.fn(),
};

describe('Server MCP POST /mcp (HTTP sungguhan)', () => {
  let app: INestApplication;
  let baseUrl: string;
  const jwt = new JwtService({ secret: TEST_SECRET });
  const openClients: Client[] = [];

  function tokenFor(id: string, role: string) {
    return jwt.sign({ sub: id, role });
  }

  async function connect(token?: string): Promise<Client> {
    const client = new Client({ name: 'test-mcp', version: '1.0.0' });
    const transport = new StreamableHTTPClientTransport(
      new URL(`${baseUrl}/mcp`),
      {
        requestInit: {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        },
      },
    );
    await client.connect(transport);
    openClients.push(client);
    return client;
  }

  async function toolNames(token?: string): Promise<string[]> {
    const client = await connect(token);
    const { tools } = await client.listTools();
    return tools.map((tool) => tool.name).sort();
  }

  function rawPost(headers: Record<string, string>) {
    return fetch(`${baseUrl}/mcp`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
        ...headers,
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/list',
        params: {},
      }),
    });
  }

  beforeAll(async () => {
    process.env['JWT_SECRET'] = TEST_SECRET;
    const moduleRef = await Test.createTestingModule({
      imports: [PassportModule, McpServerModule],
      controllers: [SecretController],
      providers: [
        JwtStrategy,
        { provide: APP_GUARD, useClass: JwtAuthGuard },
        { provide: APP_GUARD, useClass: RolesGuard },
      ],
    })
      .overrideProvider(PrismaService)
      .useValue({})
      .overrideProvider(PackageService)
      .useValue(packageService)
      .overrideProvider(TemplatesService)
      .useValue(templatesService)
      .overrideProvider(GalleriesService)
      .useValue(galleriesService)
      .compile();

    app = moduleRef.createNestApplication({ logger: false });
    await app.listen(0, '127.0.0.1');
    baseUrl = await app.getUrl();
  });

  afterEach(async () => {
    vi.clearAllMocks();
    await Promise.all(openClients.splice(0).map((client) => client.close()));
  });

  afterAll(async () => {
    await app.close();
  });

  it('guest (tanpa token) hanya melihat tool publik', async () => {
    expect(await toolNames()).toEqual([...PUBLIC_TOOLS].sort());
  });

  it('User melihat tool publik + galeri, tanpa tool write paket/template', async () => {
    const names = await toolNames(tokenFor('user-1', ROLE.USER));
    expect(names).toEqual([...PUBLIC_TOOLS, ...GALLERY_TOOLS].sort());
  });

  it('Admin mendapat tambahan tool template miliknya', async () => {
    const names = await toolNames(tokenFor('admin-1', ROLE.ADMIN));
    expect(names).toEqual(
      [...PUBLIC_TOOLS, ...GALLERY_TOOLS, ...ADMIN_TOOLS].sort(),
    );
  });

  it('Super Admin mendapat semua tool, tanpa tool menus/roles/users', async () => {
    const names = await toolNames(tokenFor('sa-1', ROLE.SUPER_ADMIN));
    expect(names).toEqual(Object.values(MCP_TOOL).sort());
    expect(names.some((name) => /menu|role|user/.test(name))).toBe(false);
  });

  it('list_active_packages mengembalikan data dari PackageService.findActive', async () => {
    packageService.findActive.mockResolvedValue([
      { id: UUID, name: 'Paket Bisnis', harga: 150000, status: 'AKTIF' },
    ]);
    const client = await connect();
    const result = await client.callTool({
      name: MCP_TOOL.LIST_ACTIVE_PACKAGES,
      arguments: {},
    });

    expect(packageService.findActive).toHaveBeenCalledTimes(1);
    expect(result.isError).toBeFalsy();
    expect(JSON.stringify(result.content)).toContain('Paket Bisnis');
  });

  it('User tidak bisa memanggil create_package dan service tidak tersentuh', async () => {
    const client = await connect(tokenFor('user-1', ROLE.USER));
    const failed = await client
      .callTool({
        name: MCP_TOOL.CREATE_PACKAGE,
        arguments: { name: 'Diskon', harga: 0 },
      })
      .then(
        (result) => result.isError === true,
        () => true,
      );

    expect(failed).toBe(true);
    expect(packageService.create).not.toHaveBeenCalled();
  });

  it('galeri: id user diambil dari token dan data share tidak bocor', async () => {
    galleriesService.findAll.mockResolvedValue([
      {
        id: UUID,
        idUsers: 'user-1',
        idTemplates: null,
        path: 'uploads/galleries/a.png',
        width: 600,
        height: 1800,
        createdAt: new Date('2026-12-01T00:00:00Z'),
        updatedAt: null,
        shareTokenHash: 'a'.repeat(64),
        shareExpiresAt: new Date('2027-01-01T00:00:00Z'),
        isDeleted: false,
        deletedAt: null,
      },
    ]);
    const client = await connect(tokenFor('user-1', ROLE.USER));
    const result = await client.callTool({
      name: MCP_TOOL.LIST_MY_GALLERIES,
      arguments: {},
    });
    const text = JSON.stringify(result.content);

    expect(galleriesService.findAll).toHaveBeenCalledWith('user-1');
    expect(text).toContain('uploads/galleries/a.png');
    expect(text).not.toContain('shareTokenHash');
    expect(text).not.toContain('shareExpiresAt');
    expect(text).not.toContain('a'.repeat(64));
  });

  it('input tool divalidasi schema (id bukan UUID ditolak)', async () => {
    const client = await connect();
    const failed = await client
      .callTool({ name: MCP_TOOL.GET_PACKAGE, arguments: { id: 'bukan-uuid' } })
      .then(
        (result) => result.isError === true,
        () => true,
      );

    expect(failed).toBe(true);
    expect(packageService.findOne).not.toHaveBeenCalled();
  });

  it('token rusak dijawab 401', async () => {
    const response = await rawPost({ Authorization: 'Bearer token-palsu' });
    expect(response.status).toBe(401);
  });

  it('Origin asing dijawab 403', async () => {
    const response = await rawPost({ Origin: 'https://evil.example' });
    expect(response.status).toBe(403);
  });

  it('GET /mcp tidak melayani stream (server stateless)', async () => {
    const response = await fetch(`${baseUrl}/mcp`, {
      headers: { Accept: 'text/event-stream' },
    });
    expect(response.status).toBe(405);
  });

  it('McpClientService (AI chat) hanya menerima tool read-only dari whitelist', async () => {
    process.env['MCP_SERVER_URL'] = `${baseUrl}/mcp`;
    packageService.findActive.mockResolvedValue([
      { id: UUID, name: 'Paket Starter', harga: 99000, status: 'AKTIF' },
    ]);
    const session = await new McpClientService().open(
      tokenFor('sa-1', ROLE.SUPER_ADMIN),
    );
    try {
      // Super Admin melihat semua tool, tapi chat hanya mendapat 7 tool baca
      expect(
        session.groqTools.map((tool) => tool.function.name).sort(),
      ).toEqual([...CHAT_TOOL_WHITELIST].sort());
      expect(await session.call(MCP_TOOL.LIST_ACTIVE_PACKAGES, '{}')).toContain(
        'Paket Starter',
      );
      // Tool write ditolak walaupun Super Admin boleh memakainya lewat MCP
      expect(
        await session.call(
          MCP_TOOL.DELETE_PACKAGE,
          JSON.stringify({ id: UUID }),
        ),
      ).toContain('tidak tersedia');
      expect(packageService.remove).not.toHaveBeenCalled();
    } finally {
      await session.close();
      delete process.env['MCP_SERVER_URL'];
    }
  });

  it('endpoint REST lain tetap wajib token', async () => {
    const response = await fetch(`${baseUrl}/rahasia`);
    expect(response.status).toBe(401);
  });
});
