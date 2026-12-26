import { Injectable, Logger } from '@nestjs/common';
import {
  Client,
  StreamableHTTPClientTransport,
} from '@modelcontextprotocol/client';
import { CHAT_TOOL_WHITELIST, MAX_TOOL_RESULT_CHARS } from './ai.constants.js';

// Format definisi tool yang diminta Groq (sama dengan OpenAI)
export interface GroqTool {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

// Satu sesi MCP untuk satu pertanyaan chat
export interface McpChatSession {
  groqTools: GroqTool[];
  call(name: string, argsJson: string): Promise<string>;
  close(): Promise<void>;
}

interface McpToolInfo {
  name: string;
  description?: string;
  inputSchema?: Record<string, unknown>;
  annotations?: { readOnlyHint?: boolean };
}

const TRUNCATED_NOTE = '\n[data dipotong]';

// Server MCP milik backend sendiri. JWT user hanya dikirim ke alamat ini.
export function getMcpServerUrl(): string {
  return (
    process.env['MCP_SERVER_URL']?.trim() ||
    `http://127.0.0.1:${process.env['PORT'] ?? 3000}/mcp`
  );
}

// Dua syarat wajib: nama ada di whitelist DAN tool ditandai read-only
export function filterChatTools<T extends McpToolInfo>(tools: T[]): T[] {
  const allowed: readonly string[] = CHAT_TOOL_WHITELIST;
  return tools.filter(
    (tool) =>
      allowed.includes(tool.name) && tool.annotations?.readOnlyHint === true,
  );
}

// inputSchema MCP dan parameters Groq sama-sama JSON Schema
export function toGroqTool(tool: McpToolInfo): GroqTool {
  return {
    type: 'function',
    function: {
      name: tool.name,
      description: tool.description ?? '',
      parameters: tool.inputSchema ?? { type: 'object', properties: {} },
    },
  };
}

// Argumen dari Groq berupa teks JSON. Yang rusak menghasilkan null.
export function parseToolArguments(
  argsJson: string,
): Record<string, unknown> | null {
  if (!argsJson.trim()) return {};
  try {
    const parsed: unknown = JSON.parse(argsJson);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return null;
  } catch {
    return null;
  }
}

export function limitToolText(text: string): string {
  if (text.length <= MAX_TOOL_RESULT_CHARS) return text;
  return (
    text.slice(0, MAX_TOOL_RESULT_CHARS - TRUNCATED_NOTE.length) +
    TRUNCATED_NOTE
  );
}

// Gabungkan blok teks dari hasil tool MCP
function toolResultText(result: { content?: unknown }): string {
  const blocks = Array.isArray(result.content) ? result.content : [];
  return blocks
    .map((block: { type?: string; text?: string }) =>
      block.type === 'text' ? (block.text ?? '') : '',
    )
    .join('\n')
    .trim();
}

// MCP client untuk AI chat: mengambil daftar tool sesuai role user (lewat
// JWT user), lalu menjalankan tool yang diminta model.
@Injectable()
export class McpClientService {
  private readonly logger = new Logger(McpClientService.name);

  async open(userToken: string): Promise<McpChatSession> {
    const client = new Client({ name: 'web-photobooth-ai', version: '1.0.0' });
    const transport = new StreamableHTTPClientTransport(
      new URL(getMcpServerUrl()),
      {
        requestInit: {
          headers: userToken ? { Authorization: `Bearer ${userToken}` } : {},
        },
      },
    );
    await client.connect(transport);

    let tools: McpToolInfo[];
    try {
      tools = filterChatTools((await client.listTools()).tools);
    } catch (error) {
      await client.close().catch(() => undefined);
      throw error;
    }
    const allowedNames = new Set(tools.map((tool) => tool.name));

    return {
      groqTools: tools.map(toGroqTool),
      call: (name, argsJson) =>
        this.callTool(client, allowedNames, name, argsJson),
      close: () => client.close(),
    };
  }

  // Selalu mengembalikan teks (tidak melempar) supaya model bisa
  // melanjutkan jawaban walaupun satu tool gagal.
  private async callTool(
    client: Client,
    allowedNames: Set<string>,
    name: string,
    argsJson: string,
  ): Promise<string> {
    if (!allowedNames.has(name)) {
      return `Fungsi ${name} tidak tersedia.`;
    }
    const args = parseToolArguments(argsJson);
    if (!args) {
      return 'Argumen fungsi tidak valid. Data tidak berhasil diambil.';
    }

    try {
      const result = await client.callTool({ name, arguments: args });
      const text = toolResultText(result);
      if (result.isError) {
        return limitToolText(`Data tidak berhasil diambil: ${text}`);
      }
      return limitToolText(text || 'Data kosong.');
    } catch (error) {
      this.logger.warn(`Tool MCP ${name} gagal: ${String(error)}`);
      return 'Data tidak berhasil diambil.';
    }
  }
}
