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
  ForbiddenException,
  Headers,
  Query,
  Res,
  StreamableFile,
  Injectable,
  Inject,
  Optional,
  UseGuards,
  HttpException,
  HttpStatus,
  type CanActivate,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { randomUUID } from 'crypto';
import { extname } from 'path';
import * as fs from 'fs';
import { type Observable, catchError, throwError } from 'rxjs';
import type { Response } from 'express';
import {
  GalleriesService,
  getCompressedSiblingPath,
} from './galleries.service.js';
import { CreateGalleryDto, ShareGalleryDto } from './dto/create-gallery.dto.js';
import { UpdateGalleryDto } from './dto/update-gallery.dto.js';
import type {
  AttachOriginalResult,
  Gallery,
  ShareUploadResult,
  SharedPhotoMetadata,
} from './galleries.service.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { OptionalPublic } from '../auth/decorators/optional-public.decorator.js';
import { Public } from '../auth/decorators/public.decorator.js';
import type { AuthUser } from '../auth/strategies/jwt.strategy.js';

const SHARE_RATE_LIMIT_MAX = 20;
const SHARE_RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;
const SHARE_RATE_LIMIT_MAX_BUCKETS = 10_000;
const SHARE_RATE_LIMIT_CLOCK = Symbol('SHARE_RATE_LIMIT_CLOCK');
const LOOPBACK_ADDRESSES = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

interface RateLimitRequest {
  ip?: string;
  headers?: Record<string, string | string[] | undefined>;
  socket?: { remoteAddress?: string };
}

function getHeaderString(
  headers: Record<string, string | string[] | undefined> | undefined,
  name: string,
): string | undefined {
  const value = headers?.[name];
  if (typeof value === 'string') return value.trim() || undefined;
  if (Array.isArray(value) && typeof value[0] === 'string') {
    return value[0].trim() || undefined;
  }
  return undefined;
}

function resolveClientIp(req: RateLimitRequest): string {
  const peer = req.socket?.remoteAddress ?? req.ip ?? 'unknown';
  // Trust Cloudflare/proxy IP headers only when connected through a local reverse proxy.
  if (LOOPBACK_ADDRESSES.has(peer)) {
    const cfIp = getHeaderString(req.headers, 'cf-connecting-ip');
    if (cfIp) return cfIp;
    const forwarded = getHeaderString(req.headers, 'x-forwarded-for');
    if (forwarded) {
      const first = forwarded.split(',')[0]?.trim();
      if (first) return first;
    }
  }
  return req.ip || peer;
}

@Injectable()
export class ShareRateLimitGuard implements CanActivate {
  private readonly buckets = new Map<string, number[]>();

  constructor(
    @Optional()
    @Inject(SHARE_RATE_LIMIT_CLOCK)
    private readonly nowFn: () => number = () => Date.now(),
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<RateLimitRequest>();
    const ip = resolveClientIp(req);
    const now = this.nowFn();
    const cutoff = now - SHARE_RATE_LIMIT_WINDOW_MS;

    if (this.buckets.size >= SHARE_RATE_LIMIT_MAX_BUCKETS) {
      for (const [key, times] of this.buckets) {
        const active = times.filter((t) => t > cutoff);
        if (active.length === 0) {
          this.buckets.delete(key);
        } else {
          this.buckets.set(key, active);
        }
      }
    }

    const recent = (this.buckets.get(ip) ?? []).filter((t) => t > cutoff);
    if (recent.length >= SHARE_RATE_LIMIT_MAX) {
      this.buckets.set(ip, recent);
      throw new HttpException(
        'Terlalu banyak unggahan dari perangkat ini. Coba lagi dalam satu jam.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    recent.push(now);
    this.buckets.set(ip, recent);
    return true;
  }
}

const shareStorage = diskStorage({
  destination: (_req, _file, cb) => {
    const uploadPath = './uploads/galleries';
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }
    cb(null, uploadPath);
  },
  filename: (_req, file, cb) => {
    const suffix =
      file.mimetype.toLowerCase() === 'image/jpeg'
        ? '.compressed.jpg'
        : '.png';
    cb(null, `share-${Date.now()}-${randomUUID().slice(0, 8)}${suffix}`);
  },
});

const shareInterceptorOptions = {
  storage: shareStorage,
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (
    _req: unknown,
    file: Express.Multer.File,
    cb: (error: Error | null, acceptFile: boolean) => void,
  ) => {
    const mime = file.mimetype.toLowerCase();
    if (mime !== 'image/png' && mime !== 'image/jpeg') {
      return cb(
        new BadRequestException(
          'Format file hasil wajib berupa gambar PNG atau JPEG',
        ),
        false,
      );
    }
    cb(null, true);
  },
};

const shareOriginalStorage = diskStorage({
  destination: (_req, _file, cb) => {
    const uploadPath = './uploads/galleries';
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }
    cb(null, uploadPath);
  },
  filename: (_req, _file, cb) => {
    cb(null, `share-orig-tmp-${Date.now()}-${randomUUID().slice(0, 8)}.png`);
  },
});

const shareOriginalInterceptorOptions = {
  storage: shareOriginalStorage,
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (
    _req: unknown,
    file: Express.Multer.File,
    cb: (error: Error | null, acceptFile: boolean) => void,
  ) => {
    if (file.mimetype.toLowerCase() !== 'image/png') {
      return cb(
        new BadRequestException('Format file foto asli wajib berupa gambar PNG'),
        false,
      );
    }
    cb(null, true);
  },
};

interface OriginalUploadRequest {
  params?: { token?: string };
  headers?: Record<string, string | string[] | undefined>;
}

@Injectable()
export class ShareOriginalUploadGuard implements CanActivate {
  constructor(
    @Inject(GalleriesService)
    private readonly galleriesService: GalleriesService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<OriginalUploadRequest>();
    const token = req.params?.token ?? '';
    const secret = getHeaderString(req.headers, 'x-share-upload-secret');
    if (!this.galleriesService.verifyPendingOriginalSecret(token, secret)) {
      throw new ForbiddenException(
        'Kunci unggah foto asli tidak valid atau sudah kedaluwarsa',
      );
    }
    return true;
  }
}

function cleanupUploadedFile(file?: Express.Multer.File) {
  if (!file?.path) return;
  for (const candidate of [file.path, getCompressedSiblingPath(file.path)]) {
    try {
      if (fs.existsSync(candidate)) {
        fs.unlinkSync(candidate);
      }
    } catch {
      continue;
    }
  }
}

@Injectable()
class CleanupUploadOnErrorInterceptor implements NestInterceptor {
  intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Observable<unknown> {
    const req = context
      .switchToHttp()
      .getRequest<{ file?: Express.Multer.File }>();
    return next.handle().pipe(
      catchError((err: unknown) => {
        cleanupUploadedFile(req?.file);
        return throwError(() => err);
      }),
    );
  }
}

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

  @OptionalPublic()
  @UseGuards(ShareRateLimitGuard)
  @Post('share')
  @UseInterceptors(
    CleanupUploadOnErrorInterceptor,
    FileInterceptor('file', shareInterceptorOptions),
  )
  async share(
    @UploadedFile() file: Express.Multer.File,
    @Body() body: ShareGalleryDto,
    @CurrentUser() user?: AuthUser,
  ): Promise<ShareUploadResult> {
    if (!file) {
      throw new BadRequestException(
        'File foto (field: file) wajib dilampirkan',
      );
    }

    try {
      return await this.galleriesService.createShare({
        relativePath: `uploads/galleries/${file.filename}`,
        absolutePath: file.path,
        mimeType: file.mimetype,
        idTemplates: body.idTemplates,
        user,
      });
    } catch (err) {
      cleanupUploadedFile(file);
      throw err;
    }
  }

  @Public()
  @UseGuards(ShareOriginalUploadGuard)
  @Post('share/:token/original')
  @UseInterceptors(
    CleanupUploadOnErrorInterceptor,
    FileInterceptor('file', shareOriginalInterceptorOptions),
  )
  async uploadShareOriginal(
    @Param('token') token: string,
    @Headers('x-share-upload-secret') uploadSecret: string | undefined,
    @UploadedFile() file: Express.Multer.File,
  ): Promise<AttachOriginalResult> {
    if (!file) {
      throw new BadRequestException(
        'File foto asli PNG (field: file) wajib dilampirkan',
      );
    }

    try {
      return await this.galleriesService.attachOriginalPng({
        token,
        secret: uploadSecret,
        absolutePath: file.path,
      });
    } catch (err) {
      cleanupUploadedFile(file);
      throw err;
    }
  }

  @Public()
  @Get('share/:token/file')
  async getSharedFile(
    @Param('token') token: string,
    @Query('download') download: string | undefined,
    @Query('variant') variant: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const resolvedVariant =
      variant === undefined || variant === '' || variant === 'original'
        ? 'original'
        : variant === 'compressed'
          ? 'compressed'
          : null;
    if (!resolvedVariant) {
      throw new BadRequestException('Varian file tidak valid');
    }

    const file = await this.galleriesService.getSharedFile(
      token,
      resolvedVariant,
    );
    const asAttachment = download === '1' || download === 'true';
    res.setHeader('Content-Type', file.contentType);
    res.setHeader('Content-Length', String(file.size));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    // Prevent edge/proxy caching of token-gated user photos after expiration.
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader(
      'Content-Disposition',
      `${asAttachment ? 'attachment' : 'inline'}; filename="${file.filename}"`,
    );
    return new StreamableFile(fs.createReadStream(file.absolutePath));
  }

  @Public()
  @Get('share/:token')
  getSharedMetadata(
    @Param('token') token: string,
  ): Promise<SharedPhotoMetadata> {
    return this.galleriesService.getSharedMetadata(token);
  }

  /**
   * Endpoint upload file langsung (multipart/form-data)
   * Menyimpan file ke folder uploads/galleries/ dan mencatat path-nya ke database
   */
  @Post('upload')
  @UseInterceptors(
    FileInterceptor('file', {
      storage,
      limits: { fileSize: 50 * 1024 * 1024 }, // 50MB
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
      limits: { fileSize: 50 * 1024 * 1024 },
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
