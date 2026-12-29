import { describe, expect, it } from 'vitest';
import { ROLE } from '../auth/constants/roles.constant.js';
import type { AuthUser } from '../auth/strategies/jwt.strategy.js';
import {
  canUseTool,
  getMcpUser,
  MCP_TOOL,
  type McpToolName,
} from './mcp-access.js';

const ALL_TOOLS = Object.values(MCP_TOOL);

const PUBLIC_TOOLS: McpToolName[] = [
  MCP_TOOL.LIST_PACKAGES,
  MCP_TOOL.LIST_ACTIVE_PACKAGES,
  MCP_TOOL.GET_PACKAGE,
  MCP_TOOL.LIST_PUBLIC_TEMPLATES,
  MCP_TOOL.GET_TEMPLATE,
];

const LOGIN_TOOLS: McpToolName[] = [
  MCP_TOOL.LIST_MY_GALLERIES,
  MCP_TOOL.GET_MY_GALLERY,
  MCP_TOOL.DELETE_MY_GALLERY,
];

const ADMIN_TOOLS: McpToolName[] = [
  MCP_TOOL.LIST_MY_TEMPLATES,
  MCP_TOOL.CREATE_TEMPLATE,
  MCP_TOOL.UPDATE_TEMPLATE,
  MCP_TOOL.DELETE_TEMPLATE,
];

function toolsFor(user?: AuthUser) {
  return ALL_TOOLS.filter((name) => canUseTool(name, user)).sort();
}

describe('mcp-access', () => {
  it('guest hanya mendapat tool publik', () => {
    expect(toolsFor(undefined)).toEqual([...PUBLIC_TOOLS].sort());
  });

  it('User mendapat tool publik + galeri miliknya, tanpa tool write paket/template', () => {
    const user = { id: 'u1', role: ROLE.USER };
    expect(toolsFor(user)).toEqual([...PUBLIC_TOOLS, ...LOGIN_TOOLS].sort());
  });

  it('Admin mendapat tambahan tool template miliknya', () => {
    const admin = { id: 'u2', role: ROLE.ADMIN };
    expect(toolsFor(admin)).toEqual(
      [...PUBLIC_TOOLS, ...LOGIN_TOOLS, ...ADMIN_TOOLS].sort(),
    );
  });

  it('Super Admin mendapat semua tool', () => {
    const superAdmin = { id: 'u3', role: ROLE.SUPER_ADMIN };
    expect(toolsFor(superAdmin)).toEqual([...ALL_TOOLS].sort());
  });

  it('nama tool yang tidak dikenal selalu ditolak', () => {
    const superAdmin = { id: 'u3', role: ROLE.SUPER_ADMIN };
    expect(canUseTool('list_users', superAdmin)).toBe(false);
    expect(canUseTool('list_menus', undefined)).toBe(false);
  });

  it('role yang tidak dikenal hanya mendapat tool publik dan login', () => {
    const unknown = { id: 'u4', role: 'Tamu Istimewa' };
    expect(toolsFor(unknown)).toEqual([...PUBLIC_TOOLS, ...LOGIN_TOOLS].sort());
  });

  it('getMcpUser membaca request.user, guest = undefined', () => {
    expect(getMcpUser(undefined)).toBeUndefined();
    expect(getMcpUser({ headers: {} })).toBeUndefined();
    const user = { id: 'u1', role: ROLE.USER };
    expect(getMcpUser({ user })).toEqual(user);
  });
});
