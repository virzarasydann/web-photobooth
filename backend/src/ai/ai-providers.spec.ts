import { describe, expect, it } from 'vitest';
import {
  DEFAULT_GEMINI_MODEL,
  DEFAULT_GROQ_MODEL,
  GEMINI_CHAT_COMPLETIONS_URL,
  GROQ_CHAT_COMPLETIONS_URL,
} from './ai.constants.js';
import { getAiProviders, reasoningEffortFor } from './ai-providers.js';

describe('getAiProviders', () => {
  it('tidak ada API key → daftar kosong', () => {
    expect(getAiProviders({})).toEqual([]);
  });

  it('key berisi spasi saja dianggap kosong', () => {
    expect(
      getAiProviders({ GROQ_API_KEY: '   ', GEMINI_API_KEY: ' ' }),
    ).toEqual([]);
  });

  it('hanya Groq → satu provider dengan model default', () => {
    const providers = getAiProviders({ GROQ_API_KEY: ' gsk_test ' });

    expect(providers).toEqual([
      {
        name: 'groq',
        label: 'Groq',
        url: GROQ_CHAT_COMPLETIONS_URL,
        apiKey: 'gsk_test',
        model: DEFAULT_GROQ_MODEL,
        classifierModel: DEFAULT_GROQ_MODEL,
        acceptsParallelToolCalls: true,
      },
    ]);
  });

  it('hanya Gemini → langsung memakai Gemini', () => {
    const providers = getAiProviders({ GEMINI_API_KEY: 'gemini_test' });

    expect(providers).toEqual([
      {
        name: 'gemini',
        label: 'Gemini',
        url: GEMINI_CHAT_COMPLETIONS_URL,
        apiKey: 'gemini_test',
        model: DEFAULT_GEMINI_MODEL,
        classifierModel: DEFAULT_GEMINI_MODEL,
        acceptsParallelToolCalls: false,
      },
    ]);
  });

  it('keduanya diisi → Groq dulu, Gemini sebagai cadangan', () => {
    const providers = getAiProviders({
      GROQ_API_KEY: 'gsk_test',
      GEMINI_API_KEY: 'gemini_test',
    });

    expect(providers.map((p) => p.name)).toEqual(['groq', 'gemini']);
  });

  it('model bisa diganti lewat env', () => {
    const [groq, gemini] = getAiProviders({
      GROQ_API_KEY: 'gsk_test',
      GROQ_MODEL: 'llama-besar',
      GROQ_CLASSIFIER_MODEL: 'llama-kecil',
      GEMINI_API_KEY: 'gemini_test',
      GEMINI_MODEL: 'gemini-3.6-flash',
    });

    expect(groq).toMatchObject({
      model: 'llama-besar',
      classifierModel: 'llama-kecil',
    });
    expect(gemini).toMatchObject({
      model: 'gemini-3.6-flash',
      classifierModel: 'gemini-3.6-flash',
    });
  });
});

describe('reasoningEffortFor', () => {
  it('Groq: hanya model gpt-oss yang dikirimi reasoning_effort', () => {
    expect(reasoningEffortFor('groq', 'openai/gpt-oss-20b')).toBe('low');
    expect(reasoningEffortFor('groq', 'llama-3.3-70b')).toBeUndefined();
  });

  it('Gemini: selalu "low" supaya token tidak habis untuk berpikir', () => {
    expect(reasoningEffortFor('gemini', DEFAULT_GEMINI_MODEL)).toBe('low');
  });
});
