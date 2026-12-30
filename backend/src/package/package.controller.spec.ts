import { Test, TestingModule } from '@nestjs/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { IS_PUBLIC_KEY } from '../auth/decorators/public.decorator.js';
import { ROLES_KEY } from '../auth/decorators/roles.decorator.js';
import { ROLE } from '../auth/constants/roles.constant.js';
import { PackageController } from './package.controller.js';
import { PackageService } from './package.service.js';

const handlerOf = (name: keyof PackageController): object =>
  Object.getOwnPropertyDescriptor(PackageController.prototype, name)
    ?.value as object;

const packageService = {
  findPublic: vi.fn(),
  findAll: vi.fn(),
  findOne: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
};

describe('PackageController', () => {
  let controller: PackageController;

  beforeEach(async () => {
    vi.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [PackageController],
      providers: [{ provide: PackageService, useValue: packageService }],
    }).compile();

    controller = module.get<PackageController>(PackageController);
  });

  it('public GET /package uses the active-only list', async () => {
    packageService.findPublic.mockResolvedValue({ message: 'ok', data: [] });

    await controller.findPublic();

    expect(packageService.findPublic).toHaveBeenCalledTimes(1);
    expect(packageService.findAll).not.toHaveBeenCalled();
  });

  it('GET /package is public and GET /package/manage is Super Admin only', () => {
    expect(Reflect.getMetadata(IS_PUBLIC_KEY, handlerOf('findPublic'))).toBe(
      true,
    );
    expect(
      Reflect.getMetadata(IS_PUBLIC_KEY, handlerOf('findAll')),
    ).toBeUndefined();
    expect(Reflect.getMetadata(ROLES_KEY, handlerOf('findAll'))).toEqual([
      ROLE.SUPER_ADMIN,
    ]);
  });

  it('create, update and remove are Super Admin only', () => {
    for (const name of ['create', 'update', 'remove'] as const) {
      expect(Reflect.getMetadata(ROLES_KEY, handlerOf(name))).toEqual([
        ROLE.SUPER_ADMIN,
      ]);
    }
  });
});
