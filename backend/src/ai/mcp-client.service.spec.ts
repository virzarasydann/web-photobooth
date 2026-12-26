import { describe, expect, it } from 'vitest';
import { MAX_TOOL_RESULT_CHARS } from './ai.constants.js';
import {
  filterChatTools,
  getMcpServerUrl,
  limitToolText,
  parseToolArguments,
  toGroqTool,
} from './mcp-client.service.js';

const schema = {
  type: 'object',
  properties: { id: { type: 'string' } },
  required: ['id'],
};

describe('filterChatTools', () => {
  it('tool write tidak lolos walaupun server menawarkannya', () => {
    const tools = [
      { name: 'list_active_packages', annotations: { readOnlyHint: true } },
      { name: 'delete_template', annotations: { destructiveHint: true } },
      { name: 'create_package', annotations: {} },
    ];
    expect(filterChatTools(tools).map((tool) => tool.name)).toEqual([
      'list_active_packages',
    ]);
  });

  it('tool read-only di luar whitelist tetap tidak lolos', () => {
    const tools = [
      { name: 'list_managed_templates', annotations: { readOnlyHint: true } },
      { name: 'list_packages', annotations: { readOnlyHint: true } },
    ];
    expect(filterChatTools(tools)).toEqual([]);
  });

  it('nama di whitelist tanpa readOnlyHint tidak lolos (dua syarat wajib)', () => {
    const tools = [{ name: 'get_package' }];
    expect(filterChatTools(tools)).toEqual([]);
  });
});

describe('toGroqTool', () => {
  it('mempertahankan nama, deskripsi, dan schema', () => {
    expect(
      toGroqTool({
        name: 'get_package',
        description: 'Detail paket',
        inputSchema: schema,
      }),
    ).toEqual({
      type: 'function',
      function: {
        name: 'get_package',
        description: 'Detail paket',
        parameters: schema,
      },
    });
  });

  it('deskripsi kosong diganti string kosong', () => {
    const tool = toGroqTool({
      name: 'list_active_packages',
      inputSchema: { type: 'object' },
    });
    expect(tool.function.description).toBe('');
  });
});

describe('parseToolArguments', () => {
  it('membaca JSON object, string kosong = tanpa argumen', () => {
    expect(parseToolArguments('{"id":"x"}')).toEqual({ id: 'x' });
    expect(parseToolArguments('')).toEqual({});
  });

  it('JSON rusak atau bukan object menghasilkan null (tidak melempar error)', () => {
    expect(parseToolArguments('{rusak')).toBeNull();
    expect(parseToolArguments('[1,2]')).toBeNull();
    expect(parseToolArguments('"teks"')).toBeNull();
  });
});

describe('limitToolText', () => {
  it('teks pendek tidak diubah', () => {
    expect(limitToolText('halo')).toBe('halo');
  });

  it('teks panjang dipotong tidak lebih dari batas', () => {
    const result = limitToolText('a'.repeat(MAX_TOOL_RESULT_CHARS + 500));
    expect(result.length).toBeLessThanOrEqual(MAX_TOOL_RESULT_CHARS);
    expect(result).toContain('[data dipotong]');
  });
});

describe('getMcpServerUrl', () => {
  it('memakai MCP_SERVER_URL bila diisi, selain itu localhost + PORT', () => {
    const original = { ...process.env };
    process.env['MCP_SERVER_URL'] = 'http://127.0.0.1:9999/mcp';
    expect(getMcpServerUrl()).toBe('http://127.0.0.1:9999/mcp');
    delete process.env['MCP_SERVER_URL'];
    process.env['PORT'] = '4000';
    expect(getMcpServerUrl()).toBe('http://127.0.0.1:4000/mcp');
    process.env = original;
  });
});
