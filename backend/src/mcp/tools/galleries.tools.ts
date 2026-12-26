import { Inject, Injectable, UseGuards } from '@nestjs/common';
import { type McpContext, Tool } from '@nestjs/mcp';
import * as z from 'zod';
import {
  type Gallery,
  GalleriesService,
} from '../../galleries/galleries.service.js';
import { MCP_TOOL, requireMcpUser } from '../mcp-access.js';
import { McpToolAccessGuard } from '../mcp-tool-access.guard.js';

const idInput = z.object({
  id: z.uuid().describe('Id foto di galeri (UUID)'),
});

// Hash token share dan masa berlakunya tidak boleh keluar lewat MCP
export function toSafeGallery(gallery: Gallery) {
  return {
    id: gallery.id,
    idTemplates: gallery.idTemplates,
    path: gallery.path,
    width: gallery.width,
    height: gallery.height,
    createdAt: gallery.createdAt,
  };
}

// Id user selalu diambil dari token, bukan dari argumen tool,
// supaya tidak bisa meminta galeri milik orang lain.
@Injectable()
@UseGuards(McpToolAccessGuard)
export class GalleriesTools {
  constructor(
    @Inject(GalleriesService)
    private readonly galleriesService: GalleriesService,
  ) {}

  @Tool({
    name: MCP_TOOL.LIST_MY_GALLERIES,
    title: 'Galeri foto saya',
    description:
      'Menampilkan daftar foto hasil photobooth milik pemanggil. Pakai untuk pertanyaan jumlah atau daftar foto.',
    annotations: { readOnlyHint: true },
  })
  async listMyGalleries(_input: unknown, ctx: McpContext) {
    const user = requireMcpUser(ctx);
    const galleries = await this.galleriesService.findAll(user.id);
    return { total: galleries.length, foto: galleries.map(toSafeGallery) };
  }

  @Tool({
    name: MCP_TOOL.GET_MY_GALLERY,
    title: 'Detail foto saya',
    description: 'Menampilkan detail satu foto milik pemanggil.',
    inputSchema: idInput,
    annotations: { readOnlyHint: true },
  })
  async getMyGallery({ id }: z.infer<typeof idInput>, ctx: McpContext) {
    const user = requireMcpUser(ctx);
    return toSafeGallery(await this.galleriesService.findOne(id, user.id));
  }

  @Tool({
    name: MCP_TOOL.DELETE_MY_GALLERY,
    title: 'Hapus foto saya',
    description: 'Menghapus satu foto milik pemanggil dari galeri.',
    inputSchema: idInput,
    annotations: { readOnlyHint: false, destructiveHint: true },
  })
  async deleteMyGallery({ id }: z.infer<typeof idInput>, ctx: McpContext) {
    const user = requireMcpUser(ctx);
    return toSafeGallery(await this.galleriesService.remove(id, user.id));
  }
}
