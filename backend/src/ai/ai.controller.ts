import { Body, Controller, Inject, Post } from '@nestjs/common';
import { AiService, type ChatAiResult } from './ai.service.js';
import { ChatAiDto } from './dto/chat-ai.dto.js';

// Terlindungi JwtAuthGuard global tanpa pembatasan role: semua pengguna terautentikasi dapat mengirim prompt AI (FR-014).
@Controller('ai')
export class AiController {
  constructor(@Inject(AiService) private readonly aiService: AiService) {}

  @Post('chat')
  chat(@Body() dto: ChatAiDto): Promise<ChatAiResult> {
    return this.aiService.chat(dto.prompt);
  }
}
