import { Inject, Injectable, UseGuards } from '@nestjs/common';
import { type McpContext, Tool } from '@nestjs/mcp';
import * as z from 'zod';
import {
  TEMPLATE_ACCESS_LEVELS,
  TEMPLATE_STATUSES,
} from '../../templates/dto/create-template.dto.js';
import {
  type TemplateRecord,
  TemplatesService,
} from '../../templates/templates.service.js';
import { getMcpUser, MCP_TOOL, requireMcpUser } from '../mcp-access.js';
import { McpToolAccessGuard } from '../mcp-tool-access.guard.js';

const idInput = z.object({
  id: z.uuid().describe('Id template (UUID)'),
});

// Aturan field disamakan dengan CreateTemplateDto
const slotConfig = z.object({
  slotIndex: z.number().int().min(1),
  shape: z.string().min(1),
  x: z.number(),
  y: z.number(),
  width: z.number().min(1),
  height: z.number().min(1),
});

const templateFields = {
  name: z.string().trim().min(1).max(20).describe('Nama template'),
  description: z.string().optional(),
  // Upload file background tetap lewat REST; di sini hanya URL/path yang sudah ada
  backgroundUrl: z
    .string()
    .optional()
    .describe('URL/path background yang sudah ada'),
  slot: z.number().int().min(1).describe('Jumlah slot foto'),
  isOverlay: z.boolean().optional(),
  slotConfigs: z.array(slotConfig).min(1).describe('Posisi tiap slot foto'),
  // Status dan accessLevel tetap disaring service sesuai role
  status: z.enum(TEMPLATE_STATUSES).optional(),
  accessLevel: z.enum(TEMPLATE_ACCESS_LEVELS).optional(),
};

const createTemplateInput = z.object(templateFields);
const updateTemplateInput = z
  .object(templateFields)
  .partial()
  .extend({ id: z.uuid().describe('Id template yang diubah') });

@Injectable()
@UseGuards(McpToolAccessGuard)
export class TemplatesTools {
  constructor(
    @Inject(TemplatesService)
    private readonly templatesService: TemplatesService,
  ) {}

  @Tool({
    name: MCP_TOOL.LIST_PUBLIC_TEMPLATES,
    title: 'Daftar template yang bisa dipakai',
    description:
      'Menampilkan template/frame foto yang bisa dipakai pemanggil (guest hanya template untuk guest).',
    annotations: { readOnlyHint: true },
  })
  listPublicTemplates(
    _input: unknown,
    ctx: McpContext,
  ): Promise<TemplateRecord[]> {
    return this.templatesService.findPublic(getMcpUser(ctx.request));
  }

  @Tool({
    name: MCP_TOOL.GET_TEMPLATE,
    title: 'Detail template',
    description:
      'Menampilkan detail satu template yang boleh dilihat pemanggil.',
    inputSchema: idInput,
    annotations: { readOnlyHint: true },
  })
  getTemplate(
    { id }: z.infer<typeof idInput>,
    ctx: McpContext,
  ): Promise<TemplateRecord> {
    return this.templatesService.findOneVisible(id, getMcpUser(ctx.request));
  }

  @Tool({
    name: MCP_TOOL.LIST_MY_TEMPLATES,
    title: 'Template milik saya',
    description: 'Menampilkan template buatan pemanggil sendiri (Admin).',
    annotations: { readOnlyHint: true },
  })
  listMyTemplates(_input: unknown, ctx: McpContext): Promise<TemplateRecord[]> {
    return this.templatesService.findMine(requireMcpUser(ctx));
  }

  @Tool({
    name: MCP_TOOL.CREATE_TEMPLATE,
    title: 'Buat template',
    description: 'Membuat template baru milik pemanggil (Admin).',
    inputSchema: createTemplateInput,
    annotations: { readOnlyHint: false, destructiveHint: false },
  })
  createTemplate(
    input: z.infer<typeof createTemplateInput>,
    ctx: McpContext,
  ): Promise<TemplateRecord> {
    return this.templatesService.create(input, requireMcpUser(ctx));
  }

  @Tool({
    name: MCP_TOOL.UPDATE_TEMPLATE,
    title: 'Ubah template',
    description: 'Mengubah template milik pemanggil (Admin).',
    inputSchema: updateTemplateInput,
    annotations: { readOnlyHint: false, destructiveHint: false },
  })
  updateTemplate(
    { id, ...data }: z.infer<typeof updateTemplateInput>,
    ctx: McpContext,
  ): Promise<TemplateRecord> {
    return this.templatesService.update(id, data, requireMcpUser(ctx));
  }

  @Tool({
    name: MCP_TOOL.DELETE_TEMPLATE,
    title: 'Hapus template',
    description: 'Menghapus template milik pemanggil (Admin).',
    inputSchema: idInput,
    annotations: { readOnlyHint: false, destructiveHint: true },
  })
  deleteTemplate({ id }: z.infer<typeof idInput>, ctx: McpContext) {
    return this.templatesService.remove(id, requireMcpUser(ctx));
  }

  @Tool({
    name: MCP_TOOL.LIST_MANAGED_TEMPLATES,
    title: 'Semua template (kelola)',
    description: 'Menampilkan semua template di sistem. Khusus Super Admin.',
    annotations: { readOnlyHint: true },
  })
  listManagedTemplates(): Promise<TemplateRecord[]> {
    return this.templatesService.findManage();
  }
}
