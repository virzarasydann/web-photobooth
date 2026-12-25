import { Test, type TestingModule } from '@nestjs/testing';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { ThrottlerGuard } from '@nestjs/throttler';
import { AiController } from './ai.controller.js';
import { AiService } from './ai.service.js';

describe('AiController', () => {
  let controller: AiController;
  let aiServiceMock: { chat: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    aiServiceMock = {
      chat: vi.fn().mockResolvedValue({
        prompt: 'Halo AI',
        reply: 'Halo juga!',
        model: 'openai/gpt-oss-20b',
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AiController],
      providers: [{ provide: AiService, useValue: aiServiceMock }],
    })
      // rate limit diuji terpisah, di sini cukup alur controller
      .overrideGuard(ThrottlerGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<AiController>(AiController);
  });

  it('forwards prompt to AiService.chat', async () => {
    const result = await controller.chat({ prompt: 'Halo AI' });

    expect(aiServiceMock.chat).toHaveBeenCalledWith('Halo AI');
    expect(result).toEqual({
      prompt: 'Halo AI',
      reply: 'Halo juga!',
      model: 'openai/gpt-oss-20b',
    });
  });
});
