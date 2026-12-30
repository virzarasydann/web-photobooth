import { ValidationPipe } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { CreateTemplateDto } from './create-template.dto.js';
import { UpdateTemplateDto } from './update-template.dto.js';

describe('CreateTemplateDto ValidationPipe', () => {
  const pipe = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  });

  const mainPipe = new ValidationPipe({
    whitelist: true,
    transform: true,
  });

  it('preserves nested slotConfigs properties when sent as multipart JSON string', async () => {
    const raw = {
      name: 'Retro Strip',
      description: 'Test',
      slot: '2',
      isOverlay: 'false',
      slotConfigs: JSON.stringify([
        { slotIndex: 1, shape: 'rect', x: 10, y: 20, width: 100, height: 150 },
        { slotIndex: 2, shape: 'circle', x: 30, y: 190, width: 100, height: 100 },
      ]),
    };

    const result = (await pipe.transform(raw, {
      type: 'body',
      metatype: CreateTemplateDto,
    })) as CreateTemplateDto;

    expect(result.slot).toBe(2);
    expect(result.isOverlay).toBe(false);
    expect(result.slotConfigs).toEqual([
      { slotIndex: 1, shape: 'rect', x: 10, y: 20, width: 100, height: 150 },
      { slotIndex: 2, shape: 'circle', x: 30, y: 190, width: 100, height: 100 },
    ]);

    const mainResult = (await mainPipe.transform(raw, {
      type: 'body',
      metatype: CreateTemplateDto,
    })) as CreateTemplateDto;
    expect(mainResult.slotConfigs[0].x).toBe(10);
    expect(mainResult.slotConfigs[1].shape).toBe('circle');
  });

  it('preserves nested slotConfigs properties when sent as JSON array', async () => {
    const raw = {
      name: 'JSON Tpl',
      slot: 1,
      isOverlay: true,
      slotConfigs: [
        { slotIndex: 1, shape: 'rect', x: 5, y: 15, width: 80, height: 60 },
      ],
    };

    const result = (await pipe.transform(raw, {
      type: 'body',
      metatype: CreateTemplateDto,
    })) as CreateTemplateDto;

    expect(result.isOverlay).toBe(true);
    expect(result.slotConfigs).toEqual([
      { slotIndex: 1, shape: 'rect', x: 5, y: 15, width: 80, height: 60 },
    ]);
  });

  it('rejects invalid nested slot items inside multipart JSON string', async () => {
    const raw = {
      name: 'Bad Slot',
      slot: '1',
      slotConfigs: JSON.stringify([{ slotIndex: 0, shape: '' }]),
    };

    await expect(
      pipe.transform(raw, { type: 'body', metatype: CreateTemplateDto }),
    ).rejects.toThrow();
  });

  it('only accepts rect or circle as slot shape', async () => {
    const buatPayload = (shape: string) => ({
      name: 'Cek Bentuk',
      slot: '1',
      slotConfigs: JSON.stringify([
        { slotIndex: 1, shape, x: 0, y: 0, width: 100, height: 100 },
      ]),
    });

    await expect(
      pipe.transform(buatPayload('segitiga'), {
        type: 'body',
        metatype: CreateTemplateDto,
      }),
    ).rejects.toMatchObject({
      response: {
        message: expect.arrayContaining([
          expect.stringContaining('Bentuk slot harus rect atau circle'),
        ]),
      },
    });

    for (const shape of ['rect', 'circle']) {
      const result = (await pipe.transform(buatPayload(shape), {
        type: 'body',
        metatype: CreateTemplateDto,
      })) as CreateTemplateDto;
      expect(result.slotConfigs[0].shape).toBe(shape);
    }
  });

  it('preserves slotConfigs in UpdateTemplateDto multipart payload', async () => {
    const raw = {
      isOverlay: 'true',
      slotConfigs: JSON.stringify([
        { slotIndex: 1, shape: 'rect', x: 12, y: 34, width: 56, height: 78 },
      ]),
    };

    const result = (await pipe.transform(raw, {
      type: 'body',
      metatype: UpdateTemplateDto,
    })) as UpdateTemplateDto;

    expect(result.isOverlay).toBe(true);
    expect(result.slotConfigs?.[0]).toEqual({
      slotIndex: 1,
      shape: 'rect',
      x: 12,
      y: 34,
      width: 56,
      height: 78,
    });
  });

  it('rejects whitespace-only template names and non-positive slot dimensions', async () => {
    await expect(
      pipe.transform(
        {
          name: '   ',
          slot: '1',
          slotConfigs: JSON.stringify([
            { slotIndex: 1, shape: 'rect', x: 0, y: 0, width: 100, height: 100 },
          ]),
        },
        { type: 'body', metatype: CreateTemplateDto },
      ),
    ).rejects.toThrow();

    await expect(
      pipe.transform(
        {
          name: 'Zero Height',
          slot: '1',
          slotConfigs: JSON.stringify([
            { slotIndex: 1, shape: 'rect', x: 0, y: 0, width: 100, height: 0 },
          ]),
        },
        { type: 'body', metatype: CreateTemplateDto },
      ),
    ).rejects.toThrow();
  });
});
