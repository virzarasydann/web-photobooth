import {
  BadGatewayException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';

const GROQ_CHAT_COMPLETIONS_URL =
  'https://api.groq.com/openai/v1/chat/completions';
const DEFAULT_GROQ_MODEL = 'openai/gpt-oss-20b';
const REQUEST_TIMEOUT_MS = 20_000;

const SYSTEM_PROMPT =
  'Kamu adalah asisten AI untuk aplikasi Web Photobooth (Prithalize / Sleepy Ruben). Bantu pengguna dengan ramah dalam bahasa Indonesia terkait pose foto, ide caption, pemilihan template strip foto, serta panduan penggunaan kamera photobooth. Jawab ringkas dan jelas.';

export interface ChatAiResult {
  prompt: string;
  reply: string;
  model: string;
}

interface GroqChatCompletionResponse {
  model?: string;
  choices?: Array<{
    message?: {
      content?: string | null;
    };
  }>;
  error?: {
    message?: string;
  };
}

@Injectable()
export class AiService {
  /**
   * Meneruskan prompt user ke Groq Chat Completions API.
   * Pencatatan riwayat ke database (FR-016 & FR-017) ditangani terpisah oleh modul riwayat.
   */
  async chat(prompt: string): Promise<ChatAiResult> {
    const apiKey = process.env['GROQ_API_KEY']?.trim();
    if (!apiKey) {
      throw new ServiceUnavailableException(
        'GROQ_API_KEY belum dikonfigurasi pada server.',
      );
    }

    const model = process.env['GROQ_MODEL']?.trim() || DEFAULT_GROQ_MODEL;

    let response: Response;
    try {
      response = await fetch(GROQ_CHAT_COMPLETIONS_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            { role: 'user', content: prompt },
          ],
          temperature: 0.7,
          max_tokens: 512,
        }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (error) {
      const isTimeout =
        error instanceof Error &&
        (error.name === 'TimeoutError' || error.name === 'AbortError');
      throw new BadGatewayException(
        isTimeout
          ? 'Permintaan ke layanan AI Groq melebihi batas waktu.'
          : 'Gagal terhubung ke layanan AI Groq.',
      );
    }

    const payload = (await response
      .json()
      .catch(() => null)) as GroqChatCompletionResponse | null;

    if (!response.ok) {
      const upstreamMessage = payload?.error?.message?.trim();
      throw new BadGatewayException(
        upstreamMessage
          ? `Layanan AI Groq menolak permintaan: ${upstreamMessage}`
          : `Layanan AI Groq mengembalikan status ${response.status}.`,
      );
    }

    const reply = payload?.choices?.[0]?.message?.content?.trim();
    if (!reply) {
      throw new BadGatewayException(
        'Layanan AI Groq tidak mengembalikan jawaban.',
      );
    }

    return {
      prompt,
      reply,
      model: payload?.model?.trim() || model,
    };
  }
}
