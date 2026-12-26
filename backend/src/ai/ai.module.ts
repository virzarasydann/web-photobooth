import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { AiController } from './ai.controller.js';
import { AiService } from './ai.service.js';
import { AI_THROTTLER_OPTIONS } from './ai.constants.js';
import { McpClientService } from './mcp-client.service.js';

@Module({
  imports: [ThrottlerModule.forRoot(AI_THROTTLER_OPTIONS)],
  controllers: [AiController],
  providers: [AiService, McpClientService],
  exports: [AiService],
})
export class AiModule {}
