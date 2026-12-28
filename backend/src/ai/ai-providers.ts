// Daftar provider AI untuk chat (FR-015). Urutan array = urutan cadangan:
// Groq dipakai lebih dulu, Gemini hanya dipakai kalau Groq gagal
// (kuota/token habis, timeout, error server, atau key salah).
// Provider yang API key-nya kosong di .env tidak dimasukkan.
import {
  DEFAULT_GEMINI_MODEL,
  DEFAULT_GROQ_MODEL,
  GEMINI_CHAT_COMPLETIONS_URL,
  GROQ_CHAT_COMPLETIONS_URL,
  REASONING_EFFORT,
  supportsReasoningEffort,
} from './ai.constants.js';

export type AiProviderName = 'groq' | 'gemini';

export interface AiProvider {
  name: AiProviderName;
  // Nama untuk log server
  label: string;
  url: string;
  apiKey: string;
  model: string;
  classifierModel: string;
  // Groq menerima parameter parallel_tool_calls. Dokumentasi Gemini tidak
  // menyebutnya, jadi tidak dikirim supaya request tidak ditolak.
  acceptsParallelToolCalls: boolean;
}

export function getAiProviders(
  env: NodeJS.ProcessEnv = process.env,
): AiProvider[] {
  const providers: AiProvider[] = [];

  const groqKey = env['GROQ_API_KEY']?.trim();
  if (groqKey) {
    const model = env['GROQ_MODEL']?.trim() || DEFAULT_GROQ_MODEL;
    providers.push({
      name: 'groq',
      label: 'Groq',
      url: GROQ_CHAT_COMPLETIONS_URL,
      apiKey: groqKey,
      model,
      classifierModel: env['GROQ_CLASSIFIER_MODEL']?.trim() || model,
      acceptsParallelToolCalls: true,
    });
  }

  const geminiKey = env['GEMINI_API_KEY']?.trim();
  if (geminiKey) {
    const model = env['GEMINI_MODEL']?.trim() || DEFAULT_GEMINI_MODEL;
    providers.push({
      name: 'gemini',
      label: 'Gemini',
      url: GEMINI_CHAT_COMPLETIONS_URL,
      apiKey: geminiKey,
      model,
      classifierModel: model,
      acceptsParallelToolCalls: false,
    });
  }

  return providers;
}

// reasoning_effort "low" supaya token tidak habis untuk berpikir:
// - Groq: hanya keluarga gpt-oss yang mendukungnya
// - Gemini 3: thinking tidak bisa dimatikan, jadi dibuat rendah
export function reasoningEffortFor(
  provider: AiProviderName,
  model: string,
): string | undefined {
  if (provider === 'gemini') return REASONING_EFFORT;
  return supportsReasoningEffort(model) ? REASONING_EFFORT : undefined;
}
