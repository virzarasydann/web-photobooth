import { HttpException, Inject, Injectable, Logger } from '@nestjs/common';
import { PackageService, type Package } from '../package/package.service.js';
import {
  AI_ERROR,
  type AiErrorInfo,
  buildSystemPrompt,
  CLASSIFIER_OPTIONS,
  CLASSIFIER_PROMPT,
  DEFAULT_GROQ_MODEL,
  FORBIDDEN_OUTPUT,
  GROQ_CHAT_COMPLETIONS_URL,
  MAIN_AI_OPTIONS,
  OUTPUT_REFUSAL_REPLY,
  parseClassifierResult,
  REASONING_EFFORT,
  REFUSAL_REPLY,
  REQUEST_TIMEOUT_MS,
  supportsReasoningEffort,
  type PackageContext,
} from './ai.constants.js';
import { normalizeReply } from './utils/normalize-reply.util.js';

export interface ChatAiResult {
  prompt: string;
  reply: string;
  model: string;
}

interface GroqMessage {
  role: 'system' | 'user';
  content: string;
}

interface GroqRequest {
  apiKey: string;
  model: string;
  messages: GroqMessage[];
  temperature: number;
  maxTokens: number;
}

interface GroqChatCompletionResponse {
  model?: string;
  choices?: Array<{
    finish_reason?: string;
    message?: {
      content?: string | null;
    };
  }>;
  error?: {
    message?: string;
  };
}

const rupiah = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

// Error dengan "code" supaya frontend bisa menampilkan alert yang sesuai
function aiException(error: AiErrorInfo): HttpException {
  return new HttpException(
    { statusCode: error.status, code: error.code, message: error.message },
    error.status,
  );
}

// Ambil kolom paket yang perlu diketahui AI saja
function toPackageContext(pkg: Package): PackageContext {
  return {
    nama: pkg.name,
    deskripsi: pkg.description ?? null,
    harga: rupiah.format(pkg.harga),
    satuan: pkg.satuan ?? null,
    catatan: pkg.catatan ?? null,
    populer: pkg.populer,
  };
}

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);

  constructor(
    @Inject(PackageService) private readonly packageService: PackageService,
  ) {}

  /**
   * Menjawab pertanyaan user dengan tiga lapis pengaman (FR-015):
   * 1. classifier menentukan pertanyaan boleh dijawab atau tidak,
   * 2. AI utama dikunci system prompt + data paket dari database,
   * 3. jawaban diperiksa lagi sebelum dikirim.
   * Pesan ke Groq selalu disusun backend; frontend hanya mengirim teks pertanyaan.
   * Pencatatan riwayat ke database (FR-016 & FR-017) ditangani terpisah oleh modul riwayat.
   */
  async chat(prompt: string): Promise<ChatAiResult> {
    const apiKey = process.env['GROQ_API_KEY']?.trim();
    if (!apiKey) {
      this.logger.error('GROQ_API_KEY belum diisi di .env');
      throw aiException(AI_ERROR.NOT_CONFIGURED);
    }

    const mainModel = process.env['GROQ_MODEL']?.trim() || DEFAULT_GROQ_MODEL;
    const classifierModel =
      process.env['GROQ_CLASSIFIER_MODEL']?.trim() || mainModel;

    // Lapis 1: di luar konteks → langsung ditolak, AI utama tidak dipanggil
    const classifier = await this.callGroq({
      apiKey,
      model: classifierModel,
      messages: [
        { role: 'system', content: CLASSIFIER_PROMPT },
        { role: 'user', content: prompt },
      ],
      temperature: CLASSIFIER_OPTIONS.temperature,
      maxTokens: CLASSIFIER_OPTIONS.maxTokens,
    });
    if (!parseClassifierResult(classifier.content)) {
      return { prompt, reply: REFUSAL_REPLY, model: classifier.model };
    }

    // Lapis 2: AI utama dengan data paket AKTIF dari database
    const packages = await this.packageService.findActive();
    const answer = await this.callGroq({
      apiKey,
      model: mainModel,
      messages: [
        {
          role: 'system',
          content: buildSystemPrompt(packages.map(toPackageContext)),
        },
        { role: 'user', content: prompt },
      ],
      temperature: MAIN_AI_OPTIONS.temperature,
      maxTokens: MAIN_AI_OPTIONS.maxTokens,
    });

    // Lapis 3: jawaban berisi kode/HTML tetap ditolak
    if (FORBIDDEN_OUTPUT.test(answer.content)) {
      return { prompt, reply: OUTPUT_REFUSAL_REPLY, model: answer.model };
    }

    // Jawaban dibersihkan dari Markdown sebelum dikirim ke frontend
    return {
      prompt,
      reply: normalizeReply(answer.content),
      model: answer.model,
    };
  }

  // Satu tempat untuk memanggil Groq, dipakai classifier dan AI utama
  private async callGroq(
    request: GroqRequest,
  ): Promise<{ content: string; model: string }> {
    let response: Response;
    try {
      response = await fetch(GROQ_CHAT_COMPLETIONS_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${request.apiKey}`,
        },
        body: JSON.stringify({
          model: request.model,
          messages: request.messages,
          temperature: request.temperature,
          max_tokens: request.maxTokens,
          ...(supportsReasoningEffort(request.model) && {
            reasoning_effort: REASONING_EFFORT,
          }),
        }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (error) {
      const isTimeout =
        error instanceof Error &&
        (error.name === 'TimeoutError' || error.name === 'AbortError');
      this.logger.warn(`Gagal memanggil Groq: ${String(error)}`);
      throw aiException(isTimeout ? AI_ERROR.TIMEOUT : AI_ERROR.UNREACHABLE);
    }

    const payload = (await response
      .json()
      .catch(() => null)) as GroqChatCompletionResponse | null;

    if (!response.ok) {
      // Pesan asli Groq hanya untuk log server, tidak dikirim ke user
      this.logger.warn(
        `Groq status ${response.status}: ${payload?.error?.message ?? '-'}`,
      );
      // 429/413 = batas pemakaian (request/token per menit atau per hari) habis
      if (response.status === 429 || response.status === 413) {
        throw aiException(AI_ERROR.QUOTA_EXCEEDED);
      }
      // 401/403 = API key salah atau tidak punya akses
      if (response.status === 401 || response.status === 403) {
        throw aiException(AI_ERROR.NOT_CONFIGURED);
      }
      throw aiException(AI_ERROR.UPSTREAM_ERROR);
    }

    const choice = payload?.choices?.[0];
    const content = choice?.message?.content?.trim();
    if (!content) {
      // finish_reason "length" = token habis sebelum model selesai menjawab
      throw aiException(
        choice?.finish_reason === 'length'
          ? AI_ERROR.TOKEN_LIMIT
          : AI_ERROR.UPSTREAM_ERROR,
      );
    }

    return { content, model: payload?.model?.trim() || request.model };
  }
}
