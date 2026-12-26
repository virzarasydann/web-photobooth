import { Body, Controller, Inject, Post, UseGuards } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { AiService, type ChatAiResult } from './ai.service.js';
import { ChatAiDto } from './dto/chat-ai.dto.js';

// Terlindungi JwtAuthGuard global tanpa pembatasan role: semua pengguna terautentikasi dapat mengirim prompt AI (FR-014).
// ThrottlerGuard membatasi jumlah pertanyaan per akun (FR-015) supaya kuota Groq tidak disalahgunakan.
@Controller('ai')
@UseGuards(ThrottlerGuard)
export class AiController {
  constructor(@Inject(AiService) private readonly aiService: AiService) {}

  @Post('chat')
  chat(@Body() dto: ChatAiDto): Promise<ChatAiResult> {
    return this.aiService.chat(dto.prompt);
  }
}
