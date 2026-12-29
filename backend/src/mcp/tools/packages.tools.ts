import { Inject, Injectable, UseGuards } from '@nestjs/common';
import { Tool } from '@nestjs/mcp';
import * as z from 'zod';
import { StatusData } from '../../package/dto/create-package.dto.js';
import { type Package, PackageService } from '../../package/package.service.js';
import { MCP_TOOL } from '../mcp-access.js';
import { McpToolAccessGuard } from '../mcp-tool-access.guard.js';

const idInput = z.object({
  id: z.uuid().describe('Id paket (UUID)'),
});

// Aturan field disamakan dengan CreatePackageDto
const packageFields = {
  name: z.string().trim().min(1).max(100).describe('Nama paket'),
  description: z.string().optional().describe('Deskripsi paket'),
  status: z.enum(StatusData).optional().describe('AKTIF atau NON_AKTIF'),
  populer: z.boolean().optional().describe('Tandai sebagai paket populer'),
  harga: z.number().int().min(0).describe('Harga dalam rupiah'),
  satuan: z.string().max(10).optional().describe('Satuan harga, mis. / bulan'),
  catatan: z.string().optional().describe('Catatan tambahan'),
};

const createPackageInput = z.object(packageFields);
const updatePackageInput = z
  .object(packageFields)
  .partial()
  .extend({ id: z.uuid().describe('Id paket yang diubah') });

@Injectable()
@UseGuards(McpToolAccessGuard)
export class PackagesTools {
  constructor(
    @Inject(PackageService) private readonly packageService: PackageService,
  ) {}

  @Tool({
    name: MCP_TOOL.LIST_PACKAGES,
    title: 'Daftar semua paket',
    description: 'Menampilkan semua paket sewa photobooth beserta statusnya.',
    annotations: { readOnlyHint: true },
  })
  listPackages() {
    return this.packageService.findAll();
  }

  @Tool({
    name: MCP_TOOL.LIST_ACTIVE_PACKAGES,
    title: 'Daftar paket aktif',
    description:
      'Menampilkan paket sewa photobooth yang sedang AKTIF (bisa dipilih pelanggan), lengkap dengan harga dan satuannya. Pakai untuk pertanyaan paket dan harga.',
    annotations: { readOnlyHint: true },
  })
  listActivePackages(): Promise<Package[]> {
    return this.packageService.findActive();
  }

  @Tool({
    name: MCP_TOOL.GET_PACKAGE,
    title: 'Detail paket',
    description: 'Menampilkan detail satu paket berdasarkan id.',
    inputSchema: idInput,
    annotations: { readOnlyHint: true },
  })
  getPackage({ id }: z.infer<typeof idInput>): Promise<Package> {
    return this.packageService.findOne(id);
  }

  @Tool({
    name: MCP_TOOL.CREATE_PACKAGE,
    title: 'Tambah paket',
    description: 'Menambah paket sewa baru. Khusus Super Admin.',
    inputSchema: createPackageInput,
    annotations: { readOnlyHint: false, destructiveHint: false },
  })
  createPackage(input: z.infer<typeof createPackageInput>): Promise<Package> {
    return this.packageService.create(input);
  }

  @Tool({
    name: MCP_TOOL.UPDATE_PACKAGE,
    title: 'Ubah paket',
    description: 'Mengubah data paket sewa. Khusus Super Admin.',
    inputSchema: updatePackageInput,
    annotations: { readOnlyHint: false, destructiveHint: false },
  })
  updatePackage({
    id,
    ...data
  }: z.infer<typeof updatePackageInput>): Promise<Package> {
    return this.packageService.update(id, data);
  }

  @Tool({
    name: MCP_TOOL.DELETE_PACKAGE,
    title: 'Hapus paket',
    description: 'Menghapus paket sewa. Khusus Super Admin.',
    inputSchema: idInput,
    annotations: { readOnlyHint: false, destructiveHint: true },
  })
  deletePackage({ id }: z.infer<typeof idInput>) {
    return this.packageService.remove(id);
  }
}
