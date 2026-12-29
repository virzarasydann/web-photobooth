// Hak akses tool MCP. File ini satu-satunya sumber aturan siapa boleh
// melihat dan memanggil tool: dipakai `filter` di McpModule (tool disembunyikan
// dan tidak bisa dipanggil) dan McpToolAccessGuard (dicek ulang tiap pemanggilan).
import { UnauthorizedException } from '@nestjs/common';
import type { McpContext, McpPrimitives, McpServing } from '@nestjs/mcp';
import { ROLE, type RoleName } from '../auth/constants/roles.constant.js';
import type { AuthUser } from '../auth/strategies/jwt.strategy.js';

// Nama semua tool. Dipakai di @Tool, peta akses, dan whitelist chat AI.
export const MCP_TOOL = {
  LIST_PACKAGES: 'list_packages',
  LIST_ACTIVE_PACKAGES: 'list_active_packages',
  GET_PACKAGE: 'get_package',
  CREATE_PACKAGE: 'create_package',
  UPDATE_PACKAGE: 'update_package',
  DELETE_PACKAGE: 'delete_package',
  LIST_PUBLIC_TEMPLATES: 'list_public_templates',
  GET_TEMPLATE: 'get_template',
  LIST_MY_TEMPLATES: 'list_my_templates',
  CREATE_TEMPLATE: 'create_template',
  UPDATE_TEMPLATE: 'update_template',
  DELETE_TEMPLATE: 'delete_template',
  LIST_MANAGED_TEMPLATES: 'list_managed_templates',
  LIST_MY_GALLERIES: 'list_my_galleries',
  GET_MY_GALLERY: 'get_my_gallery',
  DELETE_MY_GALLERY: 'delete_my_gallery',
} as const;

export type McpToolName = (typeof MCP_TOOL)[keyof typeof MCP_TOOL];

// 'publik' = tanpa login, 'login' = semua user yang login,
// daftar role = hanya role tersebut.
type ToolAccess = 'publik' | 'login' | readonly RoleName[];

const ADMIN_KE_ATAS = [ROLE.ADMIN, ROLE.SUPER_ADMIN] as const;
const SUPER_ADMIN_SAJA = [ROLE.SUPER_ADMIN] as const;

// Record memaksa setiap nama di MCP_TOOL punya aturan akses
export const TOOL_ACCESS: Record<McpToolName, ToolAccess> = {
  [MCP_TOOL.LIST_PACKAGES]: 'publik',
  [MCP_TOOL.LIST_ACTIVE_PACKAGES]: 'publik',
  [MCP_TOOL.GET_PACKAGE]: 'publik',
  [MCP_TOOL.CREATE_PACKAGE]: SUPER_ADMIN_SAJA,
  [MCP_TOOL.UPDATE_PACKAGE]: SUPER_ADMIN_SAJA,
  [MCP_TOOL.DELETE_PACKAGE]: SUPER_ADMIN_SAJA,
  [MCP_TOOL.LIST_PUBLIC_TEMPLATES]: 'publik',
  [MCP_TOOL.GET_TEMPLATE]: 'publik',
  [MCP_TOOL.LIST_MY_TEMPLATES]: ADMIN_KE_ATAS,
  [MCP_TOOL.CREATE_TEMPLATE]: ADMIN_KE_ATAS,
  [MCP_TOOL.UPDATE_TEMPLATE]: ADMIN_KE_ATAS,
  [MCP_TOOL.DELETE_TEMPLATE]: ADMIN_KE_ATAS,
  [MCP_TOOL.LIST_MANAGED_TEMPLATES]: SUPER_ADMIN_SAJA,
  [MCP_TOOL.LIST_MY_GALLERIES]: 'login',
  [MCP_TOOL.GET_MY_GALLERY]: 'login',
  [MCP_TOOL.DELETE_MY_GALLERY]: 'login',
};

// User dari request HTTP /mcp (diisi JwtAuthGuard). Guest = undefined.
export function getMcpUser(request: unknown): AuthUser | undefined {
  return (request as { user?: AuthUser } | undefined)?.user;
}

// Dipakai tool yang butuh user login (galeri, template milik sendiri)
export function requireMcpUser(ctx: McpContext): AuthUser {
  const user = getMcpUser(ctx.request);
  if (!user) {
    throw new UnauthorizedException('Tool ini hanya untuk pengguna yang login');
  }
  return user;
}

export function canUseTool(name: string, user?: AuthUser): boolean {
  const access = (TOOL_ACCESS as Record<string, ToolAccess | undefined>)[name];
  // Tool yang tidak ada di peta selalu ditolak (aman secara default)
  if (!access) return false;
  if (access === 'publik') return true;
  if (!user) return false;
  if (access === 'login') return true;
  return access.includes(user.role as RoleName);
}

// Opsi `filter` McpModule: tool yang disaring tidak tampil di tools/list
// dan tidak bisa dipanggil sama sekali.
export function filterToolsForRequest(
  primitives: McpPrimitives,
  serving: McpServing,
): Partial<McpPrimitives> {
  const user = getMcpUser(serving.request);
  return {
    tools: primitives.tools.filter((tool) => canUseTool(tool.name, user)),
  };
}
