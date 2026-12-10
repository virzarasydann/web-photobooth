import { Module } from '@nestjs/common';
import { GalleriesService } from './galleries.service.js';
import {
  GalleriesController,
  ShareOriginalUploadGuard,
  ShareRateLimitGuard,
} from './galleries.controller.js';
import { PrismaModule } from '../prisma/prisma.module.js';

@Module({
  imports: [PrismaModule],
  controllers: [GalleriesController],
  providers: [GalleriesService, ShareRateLimitGuard, ShareOriginalUploadGuard],
  exports: [GalleriesService],
})
export class GalleriesModule {}
