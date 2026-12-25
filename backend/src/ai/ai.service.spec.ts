import { HttpException, Logger } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PackageService } from '../package/package.service.js';
import {
  AI_ERROR,
  type AiErrorInfo,
  OUTPUT_REFUSAL_REPLY,
  parseClassifierResult,
  REFUSAL_REPLY,
} from './ai.constants.js';
import { AiService } from './ai.service.js';

// Memastikan error yang dilempar punya status dan code yang benar
async function expectAiError(promise: Promise<unknown>, expected: AiErrorInfo) {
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

function groqError(status: number, message: string) {
  return new Response(JSON.stringify({ error: { message } }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

// Balasan tiruan dari Groq
function groqReply(content: string, model = 'openai/gpt-oss-20b') {
  return new Response(
    JSON.stringify({ model, choices: [{ message: { content } }] }),
    { status: 200, headers: { 'Content-Type': 'application/json' } },
  );
}

function bodyOf(call: unknown[]) {
  const init = call[1] as RequestInit;
  return JSON.parse(typeof init.body === 'string' ? init.body : '{}');
}

const ALLOWED = '{"allowed": true, "category": "paket_harga"}';
const NOT_ALLOWED = '{"allowed": false, "category": "di_luar_konteks"}';

describe('AiService', () => {
  let service: AiService;
  let packageService: { findActive: ReturnType<typeof vi.fn> };
  const originalEnv = { ...process.env };
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    packageService = {
      findActive: vi.fn().mockResolvedValue([
        {
          id: 'p1',
          name: 'Paket Bisnis',
          description: 'Sewa photobooth bulanan',
          status: 'AKTIF',
          populer: true,
          harga: 150000,
          satuan: '/ bulan',
          catatan: null,
        },
      ]),
    };
    service = new AiService(packageService as unknown as PackageService);
    process.env['GROQ_API_KEY'] = 'gsk_test_key';
    delete process.env['GROQ_MODEL'];
    delete process.env['GROQ_CLASSIFIER_MODEL'];
    // log error server tidak perlu tampil saat test
    vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('GROQ_API_KEY kosong → AI_NOT_CONFIGURED (503)', async () => {
    delete process.env['GROQ_API_KEY'];
    await expectAiError(service.chat('Halo AI'), AI_ERROR.NOT_CONFIGURED);
  });

  it('lapis 1: menolak pertanyaan di luar konteks tanpa memanggil AI utama', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(groqReply(NOT_ALLOWED));
    globalThis.fetch = fetchMock as typeof fetch;

    const result = await service.chat('bikinkan HTML landing page');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(packageService.findActive).not.toHaveBeenCalled();
    expect(result.reply).toBe(REFUSAL_REPLY);
  });

  it('lapis 2: pertanyaan boleh → AI utama memakai system prompt berisi data paket dari database', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(groqReply(ALLOWED))
      .mockResolvedValueOnce(groqReply('  Paket Bisnis Rp 150.000 / bulan.  '));
    globalThis.fetch = fetchMock as typeof fetch;

    const result = await service.chat('Berapa harga paket?');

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
    expect(body.messages).toHaveLength(2);
    expect(body.messages[0].role).toBe('system');
    expect(body.messages[0].content).toContain('Paket Bisnis');
    expect(body.messages[0].content).toContain('150.000');
    expect(body.messages[1]).toEqual({
      role: 'user',
      content: 'Berapa harga paket?',
    });

    expect(result).toEqual({
      prompt: 'Berapa harga paket?',
      reply: 'Paket Bisnis Rp 150.000 / bulan.',
      model: 'openai/gpt-oss-20b',
    });
  });

  it('jawaban AI dibersihkan dari Markdown sebelum dikirim', async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValueOnce(groqReply(ALLOWED))
      .mockResolvedValueOnce(
        groqReply('1. **Booking** – pesan paket\n2. **Cetak & QR** – scan'),
      ) as typeof fetch;

    const result = await service.chat('Cara pakai photobooth?');

    expect(result.reply).toBe('1. Booking – pesan paket\n2. Cetak & QR – scan');
  });

  it('classifier memakai GROQ_CLASSIFIER_MODEL kalau diisi', async () => {
    process.env['GROQ_CLASSIFIER_MODEL'] = 'model-kecil';
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(groqReply(NOT_ALLOWED, 'model-kecil'));
    globalThis.fetch = fetchMock as typeof fetch;

    await service.chat('Siapa presiden pertama?');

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

    const result = await service.chat('Cara pakai template?');

    expect(result.reply).toBe(OUTPUT_REFUSAL_REPLY);
  });

  it('Groq 429 (kuota/token per hari habis) → AI_QUOTA_EXCEEDED, pesan asli Groq tidak bocor', async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValue(
        groqError(429, 'Rate limit reached in organization org_rahasia'),
      ) as typeof fetch;

    // message yang dicek adalah pesan kita sendiri, bukan teks "org_rahasia" dari Groq
    await expectAiError(service.chat('Halo'), AI_ERROR.QUOTA_EXCEEDED);
  });

  it('Groq 401 (API key salah) → AI_NOT_CONFIGURED', async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValue(groqError(401, 'Invalid API key')) as typeof fetch;

    await expectAiError(service.chat('Halo'), AI_ERROR.NOT_CONFIGURED);
  });

  it('Groq 500 → AI_UPSTREAM_ERROR', async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValue(groqError(500, 'internal')) as typeof fetch;

    await expectAiError(service.chat('Halo'), AI_ERROR.UPSTREAM_ERROR);
  });

  it('jawaban kosong karena token habis (finish_reason length) → AI_TOKEN_LIMIT', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [{ finish_reason: 'length', message: { content: '' } }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    ) as typeof fetch;

    await expectAiError(service.chat('Halo'), AI_ERROR.TOKEN_LIMIT);
  });

  it('Groq tidak bisa dihubungi → AI_UNREACHABLE', async () => {
    globalThis.fetch = vi
      .fn()
      .mockRejectedValue(new Error('network down')) as typeof fetch;

    await expectAiError(service.chat('Halo'), AI_ERROR.UNREACHABLE);
  });

  it('Groq terlalu lama → AI_TIMEOUT (504)', async () => {
    const timeout = new Error('timeout');
    timeout.name = 'TimeoutError';
    globalThis.fetch = vi.fn().mockRejectedValue(timeout) as typeof fetch;

    await expectAiError(service.chat('Halo'), AI_ERROR.TIMEOUT);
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
