import { HttpException, Inject, Injectable, Logger } from '@nestjs/common';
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
  MAX_TOOL_ROUNDS,
  OUTPUT_REFUSAL_REPLY,
  parseClassifierResult,
  REASONING_EFFORT,
  REFUSAL_REPLY,
  REQUEST_TIMEOUT_MS,
  supportsReasoningEffort,
} from './ai.constants.js';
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
  // Nama tool MCP yang diminta model saat menyusun jawaban
  toolsUsed: string[];
}

interface GroqToolCall {
  id: string;
  type: 'function';
  function: { name: string; arguments: string };
}

type GroqMessage =
  | { role: 'system' | 'user'; content: string }
  | { role: 'assistant'; content: string | null; tool_calls?: GroqToolCall[] }
  | { role: 'tool'; tool_call_id: string; content: string };

interface GroqRequest {
  apiKey: string;
  model: string;
  messages: GroqMessage[];
  temperature: number;
  maxTokens: number;
  tools?: GroqTool[];
}

interface GroqResult {
  content: string;
  toolCalls: GroqToolCall[];
  model: string;
}

interface GroqChatCompletionResponse {
  model?: string;
  choices?: Array<{
    finish_reason?: string;
    message?: {
      content?: string | null;
      tool_calls?: GroqToolCall[];
    };
  }>;
  error?: {
    message?: string;
  };
}

// Error dengan "code" supaya frontend bisa menampilkan alert yang sesuai
function aiException(error: AiErrorInfo): HttpException {
  return new HttpException(
    { statusCode: error.status, code: error.code, message: error.message },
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
   * Pesan ke Groq selalu disusun backend; frontend hanya mengirim teks pertanyaan.
   * Pencatatan riwayat ke database (FR-016 & FR-017) ditangani terpisah oleh modul riwayat.
   */
  async chat(prompt: string, userToken: string): Promise<ChatAiResult> {
    const apiKey = process.env['GROQ_API_KEY']?.trim();
    if (!apiKey) {
      this.logger.error('GROQ_API_KEY belum diisi di .env');
      throw aiException(AI_ERROR.NOT_CONFIGURED);
    }

    const mainModel = process.env['GROQ_MODEL']?.trim() || DEFAULT_GROQ_MODEL;
    const classifierModel =
      process.env['GROQ_CLASSIFIER_MODEL']?.trim() || mainModel;

    // Lapis 1: di luar konteks → langsung ditolak, AI utama dan MCP tidak dipakai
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
      return {
        prompt,
        reply: REFUSAL_REPLY,
        model: classifier.model,
        toolsUsed: [],
      };
    }

    // Lapis 2: AI utama dengan tool MCP read-only
    const toolsUsed: string[] = [];
    const session = await this.openMcpSession(userToken);
    let answer: GroqResult;
    try {
      answer = await this.answerWithTools({
        apiKey,
        model: mainModel,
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
        toolsUsed,
      };
    }

    // Jawaban dibersihkan dari Markdown sebelum dikirim ke frontend
    return {
      prompt,
      reply: normalizeReply(answer.content),
      model: answer.model,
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
    apiKey: string;
    model: string;
    prompt: string;
    session: McpChatSession | null;
    toolsUsed: string[];
  }): Promise<GroqResult> {
    const { apiKey, model, prompt, session, toolsUsed } = options;
    const tools = session?.groqTools ?? [];
    const messages: GroqMessage[] = [
      { role: 'system', content: buildSystemPrompt() },
      { role: 'user', content: prompt },
    ];

    for (let round = 0; ; round++) {
      const canUseTools = session !== null && tools.length > 0;
      const withTools = canUseTools && round < MAX_TOOL_ROUNDS;
      const result = await this.callGroq({
        apiKey,
        model,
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

  // Satu tempat untuk memanggil Groq, dipakai classifier dan AI utama
  private async callGroq(request: GroqRequest): Promise<GroqResult> {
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
          // Satu tool per langkah supaya urutan pemanggilan mudah diikuti
          ...(request.tools &&
            request.tools.length > 0 && {
              tools: request.tools,
              tool_choice: 'auto',
              parallel_tool_calls: false,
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
    const content = choice?.message?.content?.trim() ?? '';
    const toolCalls = choice?.message?.tool_calls ?? [];
    // Konten kosong wajar bila model meminta tool; selain itu dianggap error
    if (!content && toolCalls.length === 0) {
      // finish_reason "length" = token habis sebelum model selesai menjawab
      throw aiException(
        choice?.finish_reason === 'length'
          ? AI_ERROR.TOKEN_LIMIT
          : AI_ERROR.UPSTREAM_ERROR,
      );
    }

    return {
      content,
      toolCalls,
      model: payload?.model?.trim() || request.model,
    };
  }
}
