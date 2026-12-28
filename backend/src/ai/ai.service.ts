import { HttpException, Inject, Injectable, Logger } from '@nestjs/common';
import {
  AI_ERROR,
  type AiErrorInfo,
  ALL_PROVIDERS_FAILED_MESSAGE,
  buildSystemPrompt,
  CLASSIFIER_OPTIONS,
  CLASSIFIER_PROMPT,
  FORBIDDEN_OUTPUT,
  MAIN_AI_OPTIONS,
  MAX_TOOL_ROUNDS,
  OUTPUT_REFUSAL_REPLY,
  parseClassifierResult,
  REFUSAL_REPLY,
  REQUEST_TIMEOUT_MS,
} from './ai.constants.js';
import {
  type AiProvider,
  type AiProviderName,
  getAiProviders,
  reasoningEffortFor,
} from './ai-providers.js';
import {
  type GroqTool,
  type McpChatSession,
  McpClientService,
} from './mcp-client.service.js';
import { normalizeReply } from './utils/normalize-reply.util.js';

export interface ChatAiResult {
  prompt: string;
  reply: string;
  model: string;
  // Provider yang menjawab: Groq (utama) atau Gemini (cadangan)
  provider: AiProviderName;
  // Nama tool MCP yang diminta model saat menyusun jawaban
  toolsUsed: string[];
}

interface ChatToolCall {
  id: string;
  type: 'function';
  function: { name: string; arguments: string };
}

// Format pesan Chat Completions (format OpenAI), dipakai Groq dan Gemini
type ChatMessage =
  | { role: 'system' | 'user'; content: string }
  | { role: 'assistant'; content: string | null; tool_calls?: ChatToolCall[] }
  | { role: 'tool'; tool_call_id: string; content: string };

interface ChatRequest {
  // classifier memakai model classifier, AI utama memakai model utama
  kind: 'classifier' | 'main';
  messages: ChatMessage[];
  temperature: number;
  maxTokens: number;
  tools?: GroqTool[];
}

interface ChatResult {
  content: string;
  toolCalls: ChatToolCall[];
  model: string;
  provider: AiProviderName;
}

interface ChatCompletionResponse {
  model?: string;
  choices?: Array<{
    finish_reason?: string;
    message?: {
      content?: string | null;
      tool_calls?: ChatToolCall[];
    };
  }>;
  error?: {
    message?: string;
  };
}

// Provider yang dipakai dalam satu chat. Kalau provider gagal, index maju
// ke cadangan dan tetap di sana sampai chat selesai.
interface ProviderRoute {
  providers: AiProvider[];
  index: number;
  // Kode error tiap provider yang sudah gagal di chat ini
  failedCodes: string[];
}

// Error dari satu provider, belum dikirim ke user: masih bisa dicoba
// ulang ke provider cadangan.
class AiProviderError extends Error {
  constructor(readonly info: AiErrorInfo) {
    super(info.code);
  }
}

// Error dengan "code" supaya frontend bisa menampilkan alert yang sesuai
function aiException(
  error: AiErrorInfo,
  message: string = error.message,
): HttpException {
  return new HttpException(
    { statusCode: error.status, code: error.code, message },
    error.status,
  );
}

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);

  constructor(
    @Inject(McpClientService) private readonly mcpClient: McpClientService,
  ) {}

  /**
   * Menjawab pertanyaan user dengan tiga lapis pengaman (FR-015):
   * 1. classifier menentukan pertanyaan boleh dijawab atau tidak,
   * 2. AI utama dikunci system prompt dan mengambil data aplikasi lewat
   *    tool MCP read-only sesuai role user (token user diteruskan ke /mcp),
   * 3. jawaban diperiksa lagi sebelum dikirim.
   * Groq dipakai lebih dulu; kalau gagal, chat otomatis pindah ke Gemini.
   * Pesan ke provider AI selalu disusun backend; frontend hanya mengirim teks pertanyaan.
   * Pencatatan riwayat ke database (FR-016 & FR-017) ditangani terpisah oleh modul riwayat.
   */
  async chat(prompt: string, userToken: string): Promise<ChatAiResult> {
    const providers = getAiProviders();
    if (providers.length === 0) {
      this.logger.error('GROQ_API_KEY dan GEMINI_API_KEY belum diisi di .env');
      throw aiException(AI_ERROR.NOT_CONFIGURED);
    }
    const route: ProviderRoute = { providers, index: 0, failedCodes: [] };

    // Lapis 1: di luar konteks → langsung ditolak, AI utama dan MCP tidak dipakai
    const classifier = await this.callAi(route, {
      kind: 'classifier',
      messages: [
        { role: 'system', content: CLASSIFIER_PROMPT },
        { role: 'user', content: prompt },
      ],
      temperature: CLASSIFIER_OPTIONS.temperature,
      maxTokens: CLASSIFIER_OPTIONS.maxTokens,
    });
    if (!parseClassifierResult(classifier.content)) {
      return {
        prompt,
        reply: REFUSAL_REPLY,
        model: classifier.model,
        provider: classifier.provider,
        toolsUsed: [],
      };
    }

    // Lapis 2: AI utama dengan tool MCP read-only
    const toolsUsed: string[] = [];
    const session = await this.openMcpSession(userToken);
    let answer: ChatResult;
    try {
      answer = await this.answerWithTools({
        route,
        prompt,
        session,
        toolsUsed,
      });
    } finally {
      await session?.close().catch(() => undefined);
    }

    // Lapis 3: jawaban berisi kode/HTML tetap ditolak
    if (FORBIDDEN_OUTPUT.test(answer.content)) {
      return {
        prompt,
        reply: OUTPUT_REFUSAL_REPLY,
        model: answer.model,
        provider: answer.provider,
        toolsUsed,
      };
    }

    // Jawaban dibersihkan dari Markdown sebelum dikirim ke frontend
    return {
      prompt,
      reply: normalizeReply(answer.content),
      model: answer.model,
      provider: answer.provider,
      toolsUsed,
    };
  }

  // Kalau server MCP tidak bisa dihubungi, chat tetap jalan tanpa tool
  // (model akan menjawab belum tahu dan mengarahkan ke admin).
  private async openMcpSession(
    userToken: string,
  ): Promise<McpChatSession | null> {
    try {
      return await this.mcpClient.open(userToken);
    } catch (error) {
      this.logger.warn(`Gagal membuka sesi MCP: ${String(error)}`);
      return null;
    }
  }

  // Loop tool calling: maksimal MAX_TOOL_ROUNDS putaran tool, lalu satu
  // putaran terakhir tanpa tool supaya model wajib menjawab teks.
  private async answerWithTools(options: {
    route: ProviderRoute;
    prompt: string;
    session: McpChatSession | null;
    toolsUsed: string[];
  }): Promise<ChatResult> {
    const { route, prompt, session, toolsUsed } = options;
    const tools = session?.groqTools ?? [];
    const messages: ChatMessage[] = [
      { role: 'system', content: buildSystemPrompt() },
      { role: 'user', content: prompt },
    ];

    for (let round = 0; ; round++) {
      const canUseTools = session !== null && tools.length > 0;
      const withTools = canUseTools && round < MAX_TOOL_ROUNDS;
      const result = await this.callAi(route, {
        kind: 'main',
        messages,
        temperature: MAIN_AI_OPTIONS.temperature,
        maxTokens: MAIN_AI_OPTIONS.maxTokens,
        tools: withTools ? tools : undefined,
      });

      if (!withTools || !session || result.toolCalls.length === 0) {
        if (!result.content) throw aiException(AI_ERROR.UPSTREAM_ERROR);
        return result;
      }

      // Simpan permintaan tool dari model, lalu kirim balik hasilnya
      messages.push({
        role: 'assistant',
        content: result.content || null,
        tool_calls: result.toolCalls,
      });
      for (const call of result.toolCalls) {
        toolsUsed.push(call.function.name);
        messages.push({
          role: 'tool',
          tool_call_id: call.id,
          content: await session.call(
            call.function.name,
            call.function.arguments,
          ),
        });
      }
    }
  }

  // Memanggil provider yang sedang dipakai. Kalau gagal dan masih ada
  // cadangan, request yang sama dikirim ke provider berikutnya. Kalau semua
  // provider gagal, error dikirim ke user sebagai alert.
  private async callAi(
    route: ProviderRoute,
    request: ChatRequest,
  ): Promise<ChatResult> {
    for (;;) {
      const provider = route.providers[route.index];
      try {
        return await this.callProvider(provider, request);
      } catch (error) {
        if (!(error instanceof AiProviderError)) throw error;
        route.failedCodes.push(error.info.code);

        const backup = route.providers[route.index + 1];
        if (!backup) throw this.finalError(error.info, route.failedCodes);

        this.logger.warn(
          `${provider.label} gagal (${error.info.code}), pindah ke ${backup.label}`,
        );
        route.index++;
      }
    }
  }

  // Pesan alert: kalau AI utama dan cadangan sama-sama gagal, pesannya
  // menyebut keduanya supaya user tahu semua layanan AI sudah dicoba.
  private finalError(info: AiErrorInfo, failedCodes: string[]): HttpException {
    if (failedCodes.length < 2) return aiException(info);
    const sameCause = failedCodes.every((code) => code === info.code);
    return aiException(
      info,
      sameCause ? info.allFailedMessage : ALL_PROVIDERS_FAILED_MESSAGE,
    );
  }

  // Satu tempat untuk memanggil provider AI (Groq atau Gemini)
  private async callProvider(
    provider: AiProvider,
    request: ChatRequest,
  ): Promise<ChatResult> {
    const model =
      request.kind === 'classifier' ? provider.classifierModel : provider.model;
    const reasoningEffort = reasoningEffortFor(provider.name, model);
    const hasTools = request.tools !== undefined && request.tools.length > 0;

    let response: Response;
    try {
      response = await fetch(provider.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${provider.apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages: request.messages,
          temperature: request.temperature,
          max_tokens: request.maxTokens,
          ...(reasoningEffort && { reasoning_effort: reasoningEffort }),
          ...(hasTools && { tools: request.tools, tool_choice: 'auto' }),
          // Satu tool per langkah supaya urutan pemanggilan mudah diikuti
          ...(hasTools &&
            provider.acceptsParallelToolCalls && {
              parallel_tool_calls: false,
            }),
        }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (error) {
      const isTimeout =
        error instanceof Error &&
        (error.name === 'TimeoutError' || error.name === 'AbortError');
      this.logger.warn(`Gagal memanggil ${provider.label}: ${String(error)}`);
      throw new AiProviderError(
        isTimeout ? AI_ERROR.TIMEOUT : AI_ERROR.UNREACHABLE,
      );
    }

    const payload = (await response.json().catch(() => null)) as
      ChatCompletionResponse | ChatCompletionResponse[] | null;
    // Error Gemini kadang berbentuk array berisi satu objek error
    const body = Array.isArray(payload) ? payload[0] : payload;

    if (!response.ok) {
      const providerMessage = body?.error?.message ?? '-';
      // Pesan asli provider hanya untuk log server, tidak dikirim ke user
      this.logger.warn(
        `${provider.label} status ${response.status}: ${providerMessage}`,
      );
      // 429/413 = batas pemakaian (request/token per menit atau per hari) habis
      if (response.status === 429 || response.status === 413) {
        throw new AiProviderError(AI_ERROR.QUOTA_EXCEEDED);
      }
      // 401/403 = API key salah atau tidak punya akses. Gemini membalas key
      // yang salah dengan 400 dan pesan berisi "API key".
      const invalidKey =
        response.status === 401 ||
        response.status === 403 ||
        (response.status === 400 && /api key/i.test(providerMessage));
      if (invalidKey) {
        throw new AiProviderError(AI_ERROR.NOT_CONFIGURED);
      }
      throw new AiProviderError(AI_ERROR.UPSTREAM_ERROR);
    }

    const choice = body?.choices?.[0];
    const content = choice?.message?.content?.trim() ?? '';
    const toolCalls = choice?.message?.tool_calls ?? [];
    // Konten kosong wajar bila model meminta tool; selain itu dianggap error
    if (!content && toolCalls.length === 0) {
      // finish_reason "length" = token habis sebelum model selesai menjawab
      throw new AiProviderError(
        choice?.finish_reason === 'length'
          ? AI_ERROR.TOKEN_LIMIT
          : AI_ERROR.UPSTREAM_ERROR,
      );
    }

    return {
      content,
      toolCalls,
      model: body?.model?.trim() || model,
      provider: provider.name,
    };
  }
}
