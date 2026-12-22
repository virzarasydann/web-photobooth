import {
  BadGatewayException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AiService } from './ai.service.js';

describe('AiService', () => {
  let service: AiService;
  const originalApiKey = process.env['GROQ_API_KEY'];
  const originalModel = process.env['GROQ_MODEL'];
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    service = new AiService();
    process.env['GROQ_API_KEY'] = 'gsk_test_key';
    delete process.env['GROQ_MODEL'];
  });

  afterEach(() => {
    if (originalApiKey === undefined) {
      delete process.env['GROQ_API_KEY'];
    } else {
      process.env['GROQ_API_KEY'] = originalApiKey;
    }

    if (originalModel === undefined) {
      delete process.env['GROQ_MODEL'];
    } else {
      process.env['GROQ_MODEL'] = originalModel;
    }

    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('throws ServiceUnavailableException when GROQ_API_KEY is missing', async () => {
    delete process.env['GROQ_API_KEY'];
    await expect(service.chat('Halo AI')).rejects.toThrow(
      ServiceUnavailableException,
    );
  });

  it('sends prompt to Groq API and returns reply metadata', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          model: 'openai/gpt-oss-20b',
          choices: [{ message: { content: '  Coba pose peace sign ya!  ' } }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    globalThis.fetch = fetchMock as typeof fetch;

    const result = await service.chat('Saran pose foto dong');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.groq.com/openai/v1/chat/completions');
    expect(init.method).toBe('POST');
    expect(init.headers).toMatchObject({
      Authorization: 'Bearer gsk_test_key',
      'Content-Type': 'application/json',
    });

    const parsedBody = JSON.parse(
      typeof init.body === 'string' ? init.body : '{}',
    );
    expect(parsedBody.model).toBe('openai/gpt-oss-20b');
    expect(parsedBody.messages[1]).toEqual({
      role: 'user',
      content: 'Saran pose foto dong',
    });

    expect(result).toEqual({
      prompt: 'Saran pose foto dong',
      reply: 'Coba pose peace sign ya!',
      model: 'openai/gpt-oss-20b',
    });
  });

  it('throws BadGatewayException when Groq returns an error status', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({ error: { message: 'Invalid API key' } }),
        { status: 401, headers: { 'Content-Type': 'application/json' } },
      ),
    ) as typeof fetch;

    await expect(service.chat('Halo')).rejects.toThrow(BadGatewayException);
  });

  it('throws BadGatewayException when network fetch fails', async () => {
    globalThis.fetch = vi
      .fn()
      .mockRejectedValue(new Error('network down')) as typeof fetch;

    await expect(service.chat('Halo')).rejects.toThrow(BadGatewayException);
  });
});
