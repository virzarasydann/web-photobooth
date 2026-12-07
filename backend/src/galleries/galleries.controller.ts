import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  ParseUUIDPipe,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname } from 'path';
import * as fs from 'fs';
import { GalleriesService } from './galleries.service.js';
import { CreateGalleryDto } from './dto/create-gallery.dto.js';
import { UpdateGalleryDto } from './dto/update-gallery.dto.js';
import type { Gallery } from './galleries.service.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { AuthUser } from '../auth/strategies/jwt.strategy.js';

const storage = diskStorage({
  destination: (req, file, cb) => {
    const uploadPath = './uploads/galleries';
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }
    cb(null, uploadPath);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const ext = extname(file.originalname) || '.png';
    cb(null, `foto-${uniqueSuffix}${ext}`);
  },
});

// Semua endpoint galeri wajib login (guard global).
// Kepemilikan foto dicek di service berdasarkan id user dari token.
@Controller('galleries')
export class GalleriesController {
  constructor(private readonly galleriesService: GalleriesService) {}

  /**
   * Endpoint upload file langsung (multipart/form-data)
   * Menyimpan file ke folder uploads/galleries/ dan mencatat path-nya ke database
   */
  @Post('upload')
  @UseInterceptors(
    FileInterceptor('file', {
      storage,
      limits: { fileSize: 15 * 1024 * 1024 }, // 15MB
      fileFilter: (req, file, cb) => {
        if (!file.mimetype.match(/\/(jpg|jpeg|png|webp)$/)) {
          return cb(
            new BadRequestException(
              'Format file harus berupa gambar (jpg, jpeg, png, webp)',
            ),
            false,
          );
        }
        cb(null, true);
      },
    }),
  )
  async uploadFile(
    @UploadedFile() file: Express.Multer.File,
    @Body() body: CreateGalleryDto,
    @CurrentUser() user: AuthUser,
  ): Promise<Gallery> {
    if (!file) {
      throw new BadRequestException(
        'File foto (field: file) wajib dilampirkan',
      );
    }

    const relativePath = `uploads/galleries/${file.filename}`;

    return this.galleriesService.create(
      { path: relativePath, idTemplates: body.idTemplates },
      user.id,
    );
  }

  /**
   * Endpoint create galeri (Mendukung upload multipart file ATAU JSON path langsung)
   */
  @Post()
  @UseInterceptors(
    FileInterceptor('file', {
      storage,
      limits: { fileSize: 15 * 1024 * 1024 },
      fileFilter: (req, file, cb) => {
        if (file && !file.mimetype.match(/\/(jpg|jpeg|png|webp)$/)) {
          return cb(
            new BadRequestException(
              'Format file harus berupa gambar (jpg, jpeg, png, webp)',
            ),
            false,
          );
        }
        cb(null, true);
      },
    }),
  )
  create(
    @Body() createGalleryDto: CreateGalleryDto,
    @CurrentUser() user: AuthUser,
    @UploadedFile() file?: Express.Multer.File,
  ): Promise<Gallery> {
    if (file) {
      createGalleryDto.path = `uploads/galleries/${file.filename}`;
    }

    if (!createGalleryDto.path) {
      throw new BadRequestException(
        'Path foto atau lampiran file foto wajib diisi',
      );
    }

    return this.galleriesService.create(createGalleryDto, user.id);
  }

  @Get()
  findAll(@CurrentUser() user: AuthUser): Promise<Gallery[]> {
    return this.galleriesService.findAll(user.id);
  }

  @Get(':id')
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
  ): Promise<Gallery> {
    return this.galleriesService.findOne(id, user.id);
  }

  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateGalleryDto: UpdateGalleryDto,
    @CurrentUser() user: AuthUser,
  ): Promise<Gallery> {
    return this.galleriesService.update(id, updateGalleryDto, user.id);
  }

  @Delete(':id')
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
  ): Promise<Gallery> {
    return this.galleriesService.remove(id, user.id);
  }
}
