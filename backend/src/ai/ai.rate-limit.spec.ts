import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AI_THROTTLER_OPTIONS } from './ai.constants.js';
import { AiController } from './ai.controller.js';
import { AiService } from './ai.service.js';

describe('Rate limit POST /ai/chat', () => {
  let app: INestApplication;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      imports: [ThrottlerModule.forRoot(AI_THROTTLER_OPTIONS)],
      controllers: [AiController],
      providers: [
        {
          provide: AiService,
          useValue: {
            chat: vi.fn().mockResolvedValue({
              prompt: 'Halo',
              reply: 'Halo juga!',
              model: 'test',
            }),
          },
        },
      ],
    }).compile();

    app = module.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('menolak request ke-11 dalam satu menit dengan status 429', async () => {
    for (let i = 0; i < 10; i++) {
      await request(app.getHttpServer())
        .post('/ai/chat')
        .send({ prompt: 'Halo' })
        .expect(201);
    }

    const blocked = await request(app.getHttpServer())
      .post('/ai/chat')
      .send({ prompt: 'Halo' })
      .expect(429);

    expect(blocked.body.message).toBe(
      'Terlalu banyak pertanyaan. Tunggu sebentar lalu coba lagi.',
    );
  });
});
