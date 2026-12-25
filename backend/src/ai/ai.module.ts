import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { PackageModule } from '../package/package.module.js';
import { AiController } from './ai.controller.js';
import { AiService } from './ai.service.js';
import { AI_THROTTLER_OPTIONS } from './ai.constants.js';

@Module({
  imports: [PackageModule, ThrottlerModule.forRoot(AI_THROTTLER_OPTIONS)],
  controllers: [AiController],
  providers: [AiService],
  exports: [AiService],
})
export class AiModule {}
