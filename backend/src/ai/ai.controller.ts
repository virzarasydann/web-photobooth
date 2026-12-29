import {
  Body,
  Controller,
  Headers,
  Inject,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { AiService, type ChatAiResult } from './ai.service.js';
import { ChatAiDto } from './dto/chat-ai.dto.js';

// Ambil token mentah dari header "Authorization: Bearer <token>"
function bearerToken(authorization?: string): string {
  return authorization?.replace(/^Bearer\s+/i, '').trim() ?? '';
}

// Terlindungi JwtAuthGuard global tanpa pembatasan role: semua pengguna terautentikasi dapat mengirim prompt AI (FR-014).
// ThrottlerGuard membatasi jumlah pertanyaan per akun (FR-015) supaya kuota Groq tidak disalahgunakan.
// Token user diteruskan ke server MCP milik backend sendiri (bukan ke Groq) supaya
// AI hanya bisa membaca data yang memang boleh dilihat user tersebut.
@Controller('ai')
@UseGuards(ThrottlerGuard)
export class AiController {
  constructor(@Inject(AiService) private readonly aiService: AiService) {}

  @Post('chat')
  chat(
    @Body() dto: ChatAiDto,
    @Headers('authorization') authorization?: string,
  ): Promise<ChatAiResult> {
    return this.aiService.chat(dto.prompt, bearerToken(authorization));
  }
}
