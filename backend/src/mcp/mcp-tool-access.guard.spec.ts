import { ForbiddenException } from '@nestjs/common';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host.js';
import { describe, expect, it } from 'vitest';
import { ROLE } from '../auth/constants/roles.constant.js';
import type { AuthUser } from '../auth/strategies/jwt.strategy.js';
import { MCP_TOOL } from './mcp-access.js';
import { McpToolAccessGuard } from './mcp-tool-access.guard.js';

// Meniru context pemanggilan tool: argumen [input, McpContext], tipe 'mcp'
function toolContext(name: string, user?: AuthUser) {
  const context = new ExecutionContextHost([
    {},
    { kind: 'tool', name, request: user ? { user } : {} },
  ]);
  context.setType('mcp');
  return context;
}

describe('McpToolAccessGuard', () => {
  const guard = new McpToolAccessGuard();

  it('meloloskan tool publik untuk guest', () => {
    expect(guard.canActivate(toolContext(MCP_TOOL.LIST_ACTIVE_PACKAGES))).toBe(
      true,
    );
  });

  it('menolak tool Super Admin untuk User walaupun filter terlewati', () => {
    const user = { id: 'u1', role: ROLE.USER };
    expect(() =>
      guard.canActivate(toolContext(MCP_TOOL.DELETE_PACKAGE, user)),
    ).toThrow(ForbiddenException);
  });

  it('menolak tool galeri untuk guest', () => {
    expect(() =>
      guard.canActivate(toolContext(MCP_TOOL.LIST_MY_GALLERIES)),
    ).toThrow(ForbiddenException);
  });

  it('meloloskan tool template milik sendiri untuk Admin', () => {
    const admin = { id: 'a1', role: ROLE.ADMIN };
    expect(
      guard.canActivate(toolContext(MCP_TOOL.UPDATE_TEMPLATE, admin)),
    ).toBe(true);
  });
});
