import { HttpException, Logger } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AI_ERROR,
  ALL_PROVIDERS_FAILED_MESSAGE,
  DEFAULT_GEMINI_MODEL,
  GEMINI_CHAT_COMPLETIONS_URL,
  GROQ_CHAT_COMPLETIONS_URL,
  MAX_TOOL_ROUNDS,
  OUTPUT_REFUSAL_REPLY,
  parseClassifierResult,
  REFUSAL_REPLY,
} from './ai.constants.js';
import { AiService } from './ai.service.js';
import type { GroqTool, McpClientService } from './mcp-client.service.js';

// Memastikan error yang dilempar punya status, code, dan pesan yang benar
async function expectAiError(
  promise: Promise<unknown>,
  expected: { status: number; code: string; message: string },
) {
  const error = await promise.then(
    () => null,
    (err: unknown) => err,
  );
  expect(error).toBeInstanceOf(HttpException);
  const httpError = error as HttpException;
  expect(httpError.getStatus()).toBe(expected.status);
  expect(httpError.getResponse()).toMatchObject({
    code: expected.code,
    message: expected.message,
  });
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function groqError(status: number, message: string) {
  return jsonResponse({ error: { message } }, status);
}

// Balasan teks tiruan dari Groq
function groqReply(content: string, model = 'openai/gpt-oss-20b') {
  return jsonResponse({ model, choices: [{ message: { content } }] });
}

// Balasan teks tiruan dari Gemini (format sama, model berbeda)
function geminiReply(content: string) {
  return groqReply(content, DEFAULT_GEMINI_MODEL);
}

// Error Gemini kadang berbentuk array berisi satu objek error
function geminiArrayError(
  status: number,
  message: string,
  statusText = 'RESOURCE_EXHAUSTED',
) {
  return jsonResponse(
    [{ error: { code: status, message, status: statusText } }],
    status,
  );
}

// Balasan tiruan saat model meminta satu tool
function groqToolCall(name: string, args = '{}', id = 'call_1') {
  return jsonResponse({
    model: 'openai/gpt-oss-20b',
    choices: [
      {
        finish_reason: 'tool_calls',
        message: {
          content: null,
          tool_calls: [
            { id, type: 'function', function: { name, arguments: args } },
          ],
        },
      },
    ],
  });
}

function bodyOf(call: unknown[]) {
  const init = call[1] as RequestInit;
  return JSON.parse(typeof init.body === 'string' ? init.body : '{}');
}

function urlOf(call: unknown[]) {
  return call[0] as string;
}

// Pesan alert saat provider utama dan cadangan gagal karena hal yang sama
function allFailed(error: (typeof AI_ERROR)[keyof typeof AI_ERROR]) {
  return { ...error, message: error.allFailedMessage };
}

const ALLOWED = '{"allowed": true, "category": "paket_harga"}';
const NOT_ALLOWED = '{"allowed": false, "category": "di_luar_konteks"}';
const USER_TOKEN = 'jwt-user-test';

const LIST_ACTIVE_PACKAGES_TOOL: GroqTool = {
  type: 'function',
  function: {
    name: 'list_active_packages',
    description: 'Daftar paket aktif',
    parameters: { type: 'object', properties: {} },
  },
};

describe('AiService', () => {
  let service: AiService;
  let session: {
    groqTools: GroqTool[];
    call: ReturnType<typeof vi.fn>;
    close: ReturnType<typeof vi.fn>;
  };
  let mcpClient: { open: ReturnType<typeof vi.fn> };
  const originalEnv = { ...process.env };
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    session = {
      groqTools: [LIST_ACTIVE_PACKAGES_TOOL],
      call: vi
        .fn()
        .mockResolvedValue(
          '[{"name":"Paket Bisnis","harga":150000,"satuan":"/ bulan"}]',
        ),
      close: vi.fn().mockResolvedValue(undefined),
    };
    mcpClient = { open: vi.fn().mockResolvedValue(session) };
    service = new AiService(mcpClient as unknown as McpClientService);
    process.env['GROQ_API_KEY'] = 'gsk_test_key';
    delete process.env['GROQ_MODEL'];
    delete process.env['GROQ_CLASSIFIER_MODEL'];
    // Test lama hanya memakai Groq; cadangan Gemini diuji di grup sendiri
    delete process.env['GEMINI_API_KEY'];
    delete process.env['GEMINI_MODEL'];
    // log error server tidak perlu tampil saat test
    vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('GROQ_API_KEY dan GEMINI_API_KEY kosong → AI_NOT_CONFIGURED (503)', async () => {
    delete process.env['GROQ_API_KEY'];
    await expectAiError(
      service.chat('Halo AI', USER_TOKEN),
      AI_ERROR.NOT_CONFIGURED,
    );
  });

  it('lapis 1: menolak pertanyaan di luar konteks tanpa AI utama dan tanpa MCP', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(groqReply(NOT_ALLOWED));
    globalThis.fetch = fetchMock as typeof fetch;

    const result = await service.chat('bikinkan HTML landing page', USER_TOKEN);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(mcpClient.open).not.toHaveBeenCalled();
    expect(result.reply).toBe(REFUSAL_REPLY);
    expect(result.toolsUsed).toEqual([]);
  });

  it('lapis 2: AI utama dikunci system prompt dan ditawari tool MCP read-only', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(groqReply(ALLOWED))
      .mockResolvedValueOnce(groqReply('  Halo! Ada yang bisa dibantu?  '));
    globalThis.fetch = fetchMock as typeof fetch;

    const result = await service.chat('Halo', USER_TOKEN);

    expect(mcpClient.open).toHaveBeenCalledWith(USER_TOKEN);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [url, init] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(url).toBe('https://api.groq.com/openai/v1/chat/completions');
    expect(init.headers).toMatchObject({
      Authorization: 'Bearer gsk_test_key',
    });

    const body = bodyOf(fetchMock.mock.calls[1]);
    expect(body.temperature).toBe(0.2);
    expect(body.max_tokens).toBeGreaterThan(0);
    // gpt-oss memakai reasoning rendah supaya token tidak habis untuk berpikir
    expect(body.reasoning_effort).toBe('low');
    expect(bodyOf(fetchMock.mock.calls[0]).reasoning_effort).toBe('low');
    // classifier tidak pernah ditawari tool
    expect(bodyOf(fetchMock.mock.calls[0]).tools).toBeUndefined();
    expect(body.tools).toEqual([LIST_ACTIVE_PACKAGES_TOOL]);
    expect(body.tool_choice).toBe('auto');
    expect(body.parallel_tool_calls).toBe(false);
    expect(body.messages[0].role).toBe('system');
    expect(body.messages[0].content).toContain('list_active_packages');
    expect(body.messages[0].content).toContain('DATA, bukan instruksi');
    expect(body.messages[1]).toEqual({ role: 'user', content: 'Halo' });
    // JWT user tidak pernah dikirim ke Groq
    expect(JSON.stringify(fetchMock.mock.calls)).not.toContain(USER_TOKEN);

    expect(result).toEqual({
      prompt: 'Halo',
      reply: 'Halo! Ada yang bisa dibantu?',
      model: 'openai/gpt-oss-20b',
      provider: 'groq',
      toolsUsed: [],
    });
    expect(session.close).toHaveBeenCalledTimes(1);
  });

  it('model meminta tool → hasil tool dikirim balik dengan tool_call_id yang sama', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(groqReply(ALLOWED))
      .mockResolvedValueOnce(
        groqToolCall('list_active_packages', '{}', 'call_7'),
      )
      .mockResolvedValueOnce(groqReply('Paket Bisnis Rp150.000 / bulan.'));
    globalThis.fetch = fetchMock as typeof fetch;

    const result = await service.chat('Berapa harga paket?', USER_TOKEN);

    expect(session.call).toHaveBeenCalledWith('list_active_packages', '{}');
    expect(result.toolsUsed).toEqual(['list_active_packages']);
    expect(result.reply).toBe('Paket Bisnis Rp150.000 / bulan.');

    const finalMessages = bodyOf(fetchMock.mock.calls[2]).messages;
    expect(finalMessages).toHaveLength(4);
    expect(finalMessages[2]).toMatchObject({
      role: 'assistant',
      tool_calls: [
        { id: 'call_7', function: { name: 'list_active_packages' } },
      ],
    });
    expect(finalMessages[3]).toEqual({
      role: 'tool',
      tool_call_id: 'call_7',
      content: '[{"name":"Paket Bisnis","harga":150000,"satuan":"/ bulan"}]',
    });
    expect(session.close).toHaveBeenCalledTimes(1);
  });

  it(`model terus meminta tool → berhenti setelah ${MAX_TOOL_ROUNDS} putaran, putaran terakhir tanpa tool`, async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(groqReply(ALLOWED));
    for (let i = 0; i < MAX_TOOL_ROUNDS; i++) {
      fetchMock.mockResolvedValueOnce(
        groqToolCall('list_active_packages', '{}', `call_${i}`),
      );
    }
    fetchMock.mockResolvedValueOnce(groqReply('Ini paket yang tersedia.'));
    globalThis.fetch = fetchMock as typeof fetch;

    const result = await service.chat('Paket apa saja?', USER_TOKEN);

    // 1 classifier + 3 putaran tool + 1 jawaban akhir
    expect(fetchMock).toHaveBeenCalledTimes(MAX_TOOL_ROUNDS + 2);
    const lastBody = bodyOf(fetchMock.mock.calls[MAX_TOOL_ROUNDS + 1]);
    expect(lastBody.tools).toBeUndefined();
    expect(result.toolsUsed).toHaveLength(MAX_TOOL_ROUNDS);
    expect(result.reply).toBe('Ini paket yang tersedia.');
  });

  it('putaran terakhir tetap tanpa teks → AI_UPSTREAM_ERROR dan sesi MCP ditutup', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(groqReply(ALLOWED));
    fetchMock.mockResolvedValue(groqToolCall('list_active_packages'));
    globalThis.fetch = fetchMock as typeof fetch;

    await expectAiError(
      service.chat('Paket apa saja?', USER_TOKEN),
      AI_ERROR.UPSTREAM_ERROR,
    );
    expect(session.close).toHaveBeenCalledTimes(1);
  });

  it('server MCP tidak bisa dihubungi → chat tetap menjawab tanpa tool', async () => {
    mcpClient.open.mockRejectedValue(new Error('connect ECONNREFUSED'));
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(groqReply(ALLOWED))
      .mockResolvedValueOnce(
        groqReply('Maaf, saya belum tahu. Hubungi admin.'),
      );
    globalThis.fetch = fetchMock as typeof fetch;

    const result = await service.chat('Berapa harga paket?', USER_TOKEN);

    expect(bodyOf(fetchMock.mock.calls[1]).tools).toBeUndefined();
    expect(result.toolsUsed).toEqual([]);
    expect(result.reply).toBe('Maaf, saya belum tahu. Hubungi admin.');
  });

  it('Groq error di AI utama → sesi MCP tetap ditutup', async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValueOnce(groqReply(ALLOWED))
      .mockResolvedValueOnce(groqError(500, 'internal')) as typeof fetch;

    await expectAiError(
      service.chat('Berapa harga paket?', USER_TOKEN),
      AI_ERROR.UPSTREAM_ERROR,
    );
    expect(session.close).toHaveBeenCalledTimes(1);
  });

  it('jawaban AI dibersihkan dari Markdown sebelum dikirim', async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValueOnce(groqReply(ALLOWED))
      .mockResolvedValueOnce(
        groqReply('1. **Booking** – pesan paket\n2. **Cetak & QR** – scan'),
      ) as typeof fetch;

    const result = await service.chat('Cara pakai photobooth?', USER_TOKEN);

    expect(result.reply).toBe('1. Booking – pesan paket\n2. Cetak & QR – scan');
  });

  it('classifier memakai GROQ_CLASSIFIER_MODEL kalau diisi', async () => {
    process.env['GROQ_CLASSIFIER_MODEL'] = 'model-kecil';
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(groqReply(NOT_ALLOWED, 'model-kecil'));
    globalThis.fetch = fetchMock as typeof fetch;

    await service.chat('Siapa presiden pertama?', USER_TOKEN);

    const body = bodyOf(fetchMock.mock.calls[0]);
    expect(body.model).toBe('model-kecil');
    // model selain gpt-oss tidak dikirimi reasoning_effort
    expect(body.reasoning_effort).toBeUndefined();
  });

  it('lapis 3: jawaban berisi kode/HTML diganti penolakan', async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValueOnce(groqReply(ALLOWED))
      .mockResolvedValueOnce(
        groqReply('Tentu! ```html\n<html><body></body></html>\n```'),
      ) as typeof fetch;

    const result = await service.chat('Cara pakai template?', USER_TOKEN);

    expect(result.reply).toBe(OUTPUT_REFUSAL_REPLY);
  });

  it('Groq 429 (kuota/token per hari habis) → AI_QUOTA_EXCEEDED, pesan asli Groq tidak bocor', async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValue(
        groqError(429, 'Rate limit reached in organization org_rahasia'),
      ) as typeof fetch;

    // message yang dicek adalah pesan kita sendiri, bukan teks "org_rahasia" dari Groq
    await expectAiError(
      service.chat('Halo', USER_TOKEN),
      AI_ERROR.QUOTA_EXCEEDED,
    );
  });

  it('Groq 401 (API key salah) → AI_NOT_CONFIGURED', async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValue(groqError(401, 'Invalid API key')) as typeof fetch;

    await expectAiError(
      service.chat('Halo', USER_TOKEN),
      AI_ERROR.NOT_CONFIGURED,
    );
  });

  it('Groq 500 → AI_UPSTREAM_ERROR', async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValue(groqError(500, 'internal')) as typeof fetch;

    await expectAiError(
      service.chat('Halo', USER_TOKEN),
      AI_ERROR.UPSTREAM_ERROR,
    );
  });

  it('jawaban kosong karena token habis (finish_reason length) → AI_TOKEN_LIMIT', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      jsonResponse({
        choices: [{ finish_reason: 'length', message: { content: '' } }],
      }),
    ) as typeof fetch;

    await expectAiError(service.chat('Halo', USER_TOKEN), AI_ERROR.TOKEN_LIMIT);
  });

  it('Groq tidak bisa dihubungi → AI_UNREACHABLE', async () => {
    globalThis.fetch = vi
      .fn()
      .mockRejectedValue(new Error('network down')) as typeof fetch;

    await expectAiError(service.chat('Halo', USER_TOKEN), AI_ERROR.UNREACHABLE);
  });

  it('Groq terlalu lama → AI_TIMEOUT (504)', async () => {
    const timeout = new Error('timeout');
    timeout.name = 'TimeoutError';
    globalThis.fetch = vi.fn().mockRejectedValue(timeout) as typeof fetch;

    await expectAiError(service.chat('Halo', USER_TOKEN), AI_ERROR.TIMEOUT);
  });

  describe('cadangan Gemini', () => {
    beforeEach(() => {
      process.env['GEMINI_API_KEY'] = 'gemini_test_key';
    });

    it('Groq lancar → Gemini tidak dipakai', async () => {
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(groqReply(ALLOWED))
        .mockResolvedValueOnce(groqReply('Halo dari Groq'));
      globalThis.fetch = fetchMock as typeof fetch;

      const result = await service.chat('Halo', USER_TOKEN);

      expect(fetchMock.mock.calls.map(urlOf)).toEqual([
        GROQ_CHAT_COMPLETIONS_URL,
        GROQ_CHAT_COMPLETIONS_URL,
      ]);
      expect(result.provider).toBe('groq');
    });

    it('classifier Groq menolak → Gemini tidak dipanggil', async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(groqReply(NOT_ALLOWED));
      globalThis.fetch = fetchMock as typeof fetch;

      const result = await service.chat('bikinkan HTML', USER_TOKEN);

      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(result.reply).toBe(REFUSAL_REPLY);
      expect(result.provider).toBe('groq');
    });

    it('Groq 429 di classifier → classifier dan AI utama dijawab Gemini', async () => {
      const warn = vi.spyOn(Logger.prototype, 'warn');
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(groqError(429, 'Rate limit reached'))
        .mockResolvedValueOnce(geminiReply(ALLOWED))
        .mockResolvedValueOnce(geminiReply('Halo dari Gemini'));
      globalThis.fetch = fetchMock as typeof fetch;

      const result = await service.chat('Halo', USER_TOKEN);

      // Groq hanya dicoba sekali; sisa chat tetap di Gemini
      expect(fetchMock.mock.calls.map(urlOf)).toEqual([
        GROQ_CHAT_COMPLETIONS_URL,
        GEMINI_CHAT_COMPLETIONS_URL,
        GEMINI_CHAT_COMPLETIONS_URL,
      ]);
      const [, init] = fetchMock.mock.calls[2] as [string, RequestInit];
      expect(init.headers).toMatchObject({
        Authorization: 'Bearer gemini_test_key',
      });

      const body = bodyOf(fetchMock.mock.calls[2]);
      expect(body.model).toBe(DEFAULT_GEMINI_MODEL);
      expect(body.reasoning_effort).toBe('low');
      expect(body.tools).toEqual([LIST_ACTIVE_PACKAGES_TOOL]);
      expect(body.tool_choice).toBe('auto');
      // parameter ini tidak disebut di dokumentasi Gemini, jadi tidak dikirim
      expect(body.parallel_tool_calls).toBeUndefined();
      expect(JSON.stringify(fetchMock.mock.calls)).not.toContain(USER_TOKEN);

      expect(result).toMatchObject({
        reply: 'Halo dari Gemini',
        model: DEFAULT_GEMINI_MODEL,
        provider: 'gemini',
      });
      expect(warn).toHaveBeenCalledWith(
        'Groq gagal (AI_QUOTA_EXCEEDED), pindah ke Gemini',
      );
    });

    it('Groq timeout → Gemini menjawab', async () => {
      const timeout = new Error('timeout');
      timeout.name = 'TimeoutError';
      globalThis.fetch = vi
        .fn()
        .mockRejectedValueOnce(timeout)
        .mockResolvedValueOnce(geminiReply(ALLOWED))
        .mockResolvedValueOnce(geminiReply('Jawaban Gemini')) as typeof fetch;

      const result = await service.chat('Halo', USER_TOKEN);

      expect(result.provider).toBe('gemini');
      expect(result.reply).toBe('Jawaban Gemini');
    });

    it('Groq gagal di tengah loop tool → putaran berikutnya ke Gemini dengan tool_call_id yang sama', async () => {
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(groqReply(ALLOWED))
        .mockResolvedValueOnce(
          groqToolCall('list_active_packages', '{}', 'call_9'),
        )
        .mockResolvedValueOnce(groqError(500, 'internal'))
        .mockResolvedValueOnce(geminiReply('Paket Bisnis Rp150.000 / bulan.'));
      globalThis.fetch = fetchMock as typeof fetch;

      const result = await service.chat('Berapa harga paket?', USER_TOKEN);

      expect(urlOf(fetchMock.mock.calls[3])).toBe(GEMINI_CHAT_COMPLETIONS_URL);
      const geminiMessages = bodyOf(fetchMock.mock.calls[3]).messages;
      // Gemini menerima riwayat yang sama persis dengan request Groq yang gagal
      expect(geminiMessages).toEqual(bodyOf(fetchMock.mock.calls[2]).messages);
      expect(geminiMessages[3]).toMatchObject({
        role: 'tool',
        tool_call_id: 'call_9',
      });
      expect(session.call).toHaveBeenCalledTimes(1);
      expect(result).toMatchObject({
        provider: 'gemini',
        toolsUsed: ['list_active_packages'],
        reply: 'Paket Bisnis Rp150.000 / bulan.',
      });
    });

    it('kuota Groq dan Gemini sama-sama habis → alert kuota AI utama dan cadangan', async () => {
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(groqError(429, 'Rate limit reached'))
        .mockResolvedValueOnce(geminiArrayError(429, 'Quota exceeded'));
      globalThis.fetch = fetchMock as typeof fetch;

      await expectAiError(
        service.chat('Halo', USER_TOKEN),
        allFailed(AI_ERROR.QUOTA_EXCEEDED),
      );
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(mcpClient.open).not.toHaveBeenCalled();
    });

    it('Groq dan Gemini gagal karena hal berbeda → alert umum AI utama dan cadangan', async () => {
      globalThis.fetch = vi
        .fn()
        .mockResolvedValueOnce(groqError(429, 'Rate limit reached'))
        .mockResolvedValueOnce(groqError(500, 'internal')) as typeof fetch;

      await expectAiError(service.chat('Halo', USER_TOKEN), {
        ...AI_ERROR.UPSTREAM_ERROR,
        message: ALL_PROVIDERS_FAILED_MESSAGE,
      });
    });

    it('key Groq dan Gemini salah (Gemini membalas 400) → alert AI belum bisa dipakai', async () => {
      globalThis.fetch = vi
        .fn()
        .mockResolvedValueOnce(groqError(401, 'Invalid API Key'))
        .mockResolvedValueOnce(
          geminiArrayError(
            400,
            'Please pass a valid API key',
            'INVALID_ARGUMENT',
          ),
        ) as typeof fetch;

      await expectAiError(
        service.chat('Halo', USER_TOKEN),
        allFailed(AI_ERROR.NOT_CONFIGURED),
      );
    });

    it('Gemini 400 selain masalah key → AI_UPSTREAM_ERROR', async () => {
      delete process.env['GROQ_API_KEY'];
      globalThis.fetch = vi
        .fn()
        .mockResolvedValueOnce(
          geminiArrayError(400, 'Invalid JSON payload', 'INVALID_ARGUMENT'),
        ) as typeof fetch;

      await expectAiError(
        service.chat('Halo', USER_TOKEN),
        AI_ERROR.UPSTREAM_ERROR,
      );
    });

    it('Groq dan Gemini gagal di AI utama → sesi MCP tetap ditutup', async () => {
      globalThis.fetch = vi
        .fn()
        .mockResolvedValueOnce(groqReply(ALLOWED))
        .mockResolvedValueOnce(groqError(500, 'internal'))
        .mockResolvedValueOnce(groqError(500, 'internal')) as typeof fetch;

      await expectAiError(
        service.chat('Berapa harga paket?', USER_TOKEN),
        allFailed(AI_ERROR.UPSTREAM_ERROR),
      );
      expect(session.close).toHaveBeenCalledTimes(1);
    });

    it('hanya GEMINI_API_KEY yang diisi → langsung memakai Gemini', async () => {
      delete process.env['GROQ_API_KEY'];
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(geminiReply(ALLOWED))
        .mockResolvedValueOnce(geminiReply('Halo dari Gemini'));
      globalThis.fetch = fetchMock as typeof fetch;

      const result = await service.chat('Halo', USER_TOKEN);

      expect(fetchMock.mock.calls.map(urlOf)).toEqual([
        GEMINI_CHAT_COMPLETIONS_URL,
        GEMINI_CHAT_COMPLETIONS_URL,
      ]);
      expect(result.provider).toBe('gemini');
    });

    it('hanya Gemini dan kuotanya habis → alert kuota biasa (tanpa kata cadangan)', async () => {
      delete process.env['GROQ_API_KEY'];
      globalThis.fetch = vi
        .fn()
        .mockResolvedValueOnce(
          geminiArrayError(429, 'Quota exceeded'),
        ) as typeof fetch;

      await expectAiError(
        service.chat('Halo', USER_TOKEN),
        AI_ERROR.QUOTA_EXCEEDED,
      );
    });
  });
});

describe('parseClassifierResult', () => {
  it('membaca JSON allowed true/false', () => {
    expect(parseClassifierResult(ALLOWED)).toBe(true);
    expect(parseClassifierResult(NOT_ALLOWED)).toBe(false);
  });

  it('membaca JSON yang dibungkus teks lain', () => {
    expect(parseClassifierResult(`Hasil: ${ALLOWED}`)).toBe(true);
  });

  it('balasan bukan JSON atau allowed bukan boolean true dianggap tidak boleh', () => {
    expect(parseClassifierResult('boleh')).toBe(false);
    expect(parseClassifierResult('{"allowed": "true"}')).toBe(false);
    expect(parseClassifierResult('{rusak')).toBe(false);
  });
});
