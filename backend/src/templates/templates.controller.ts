import {
  BadRequestException,
  Body,
  type CallHandler,
  Controller,
  Delete,
  type ExecutionContext,
  Get,
  Injectable,
  type NestInterceptor,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import * as fs from 'fs';
import { type Observable, catchError, throwError } from 'rxjs';
import { ROLE } from '../auth/constants/roles.constant.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { OptionalPublic } from '../auth/decorators/optional-public.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import type { AuthUser } from '../auth/strategies/jwt.strategy.js';
import { CreateTemplateDto } from './dto/create-template.dto.js';
import { UpdateTemplateDto } from './dto/update-template.dto.js';
import {
  TemplatesService,
  type TemplateRecord,
} from './templates.service.js';

const ALLOWED_IMAGE_MIME_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const templateStorage = diskStorage({
  destination: (_req, _file, cb) => {
    const uploadPath = './uploads/templates';
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }
    cb(null, uploadPath);
  },
  filename: (_req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const ext =
      ALLOWED_IMAGE_MIME_EXT[file.mimetype.toLowerCase()] ?? '.png';
    cb(null, `template-${uniqueSuffix}${ext}`);
  },
});

const backgroundInterceptorOptions = {
  storage: templateStorage,
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter: (
    _req: unknown,
    file: Express.Multer.File,
    cb: (error: Error | null, acceptFile: boolean) => void,
  ) => {
    if (file && !(file.mimetype.toLowerCase() in ALLOWED_IMAGE_MIME_EXT)) {
      return cb(
        new BadRequestException(
          'Format gambar background harus jpg, jpeg, png, atau webp',
        ),
        false,
      );
    }
    cb(null, true);
  },
};

function cleanupUploadedFile(file?: Express.Multer.File) {
  if (!file?.path) return;
  try {
    if (fs.existsSync(file.path)) {
      fs.unlinkSync(file.path);
    }
  } catch {
    // Abaikan error hapus file sementara
  }
}

// Hapus file upload jika ValidationPipe, ParseUUIDPipe, atau service gagal
// setelah FileInterceptor menulis file ke disk.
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

@Controller('templates')
export class TemplatesController {
  constructor(private readonly templatesService: TemplatesService) {}

  @OptionalPublic()
  @Get()
  findPublic(@CurrentUser() user?: AuthUser): Promise<TemplateRecord[]> {
    return this.templatesService.findPublic(user);
  }

  // Didaftarkan sebelum :id supaya "mine" dan "manage" tidak ditangkap ParseUUIDPipe.
  @Get('mine')
  @Roles(ROLE.ADMIN, ROLE.SUPER_ADMIN)
  findMine(@CurrentUser() user: AuthUser): Promise<TemplateRecord[]> {
    return this.templatesService.findMine(user);
  }

  @Get('manage')
  @Roles(ROLE.SUPER_ADMIN)
  findManage(): Promise<TemplateRecord[]> {
    return this.templatesService.findManage();
  }

  @OptionalPublic()
  @Get(':id')
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user?: AuthUser,
  ): Promise<TemplateRecord> {
    return this.templatesService.findOneVisible(id, user);
  }

  @Post()
  @Roles(ROLE.ADMIN, ROLE.SUPER_ADMIN)
  @UseInterceptors(
    CleanupUploadOnErrorInterceptor,
    FileInterceptor('background', backgroundInterceptorOptions),
  )
  async create(
    @Body() createTemplateDto: CreateTemplateDto,
    @CurrentUser() user: AuthUser,
    @UploadedFile() file?: Express.Multer.File,
  ): Promise<TemplateRecord> {
    const uploadedBackgroundUrl = file
      ? `uploads/templates/${file.filename}`
      : undefined;
    try {
      return await this.templatesService.create(
        createTemplateDto,
        user,
        uploadedBackgroundUrl,
      );
    } catch (err) {
      cleanupUploadedFile(file);
      throw err;
    }
  }

  @Patch(':id')
  @Roles(ROLE.ADMIN, ROLE.SUPER_ADMIN)
  @UseInterceptors(
    CleanupUploadOnErrorInterceptor,
    FileInterceptor('background', backgroundInterceptorOptions),
  )
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateTemplateDto: UpdateTemplateDto,
    @CurrentUser() user: AuthUser,
    @UploadedFile() file?: Express.Multer.File,
  ): Promise<TemplateRecord> {
    const uploadedBackgroundUrl = file
      ? `uploads/templates/${file.filename}`
      : undefined;
    try {
      return await this.templatesService.update(
        id,
        updateTemplateDto,
        user,
        uploadedBackgroundUrl,
      );
    } catch (err) {
      cleanupUploadedFile(file);
      throw err;
    }
  }

  @Delete(':id')
  @Roles(ROLE.ADMIN, ROLE.SUPER_ADMIN)
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
  ): Promise<{ message: string }> {
    return this.templatesService.remove(id, user);
  }
}
