import { Module } from '@nestjs/common';
import { McpModule } from '@nestjs/mcp';
import { OptionalPublic } from '../auth/decorators/optional-public.decorator.js';
import { GalleriesModule } from '../galleries/galleries.module.js';
import { PackageModule } from '../package/package.module.js';
import { TemplatesModule } from '../templates/templates.module.js';
import { filterToolsForRequest } from './mcp-access.js';
import { McpToolAccessGuard } from './mcp-tool-access.guard.js';
import { GalleriesTools } from './tools/galleries.tools.js';
import { PackagesTools } from './tools/packages.tools.js';
import { TemplatesTools } from './tools/templates.tools.js';

// Satu server MCP untuk seluruh backend di POST /mcp (Streamable HTTP).
// Tool dikelompokkan per module di folder tools/. Menus, roles, dan users
// sengaja tidak dijadikan tool.
@Module({
  imports: [
    PackageModule,
    TemplatesModule,
    GalleriesModule,
    McpModule.forRoot({
      name: 'sleepy-ruben-photobooth',
      version: '1.0.0',
      instructions:
        'Data layanan photobooth Sleepy Ruben: paket sewa, template foto, dan galeri foto milik pengguna. Tool yang tersedia menyesuaikan role pemanggil.',
      // Endpoint /mcp memakai JwtAuthGuard global: tanpa token = guest,
      // token valid = request.user terisi, token salah = 401.
      decorators: [OptionalPublic()],
      filter: filterToolsForRequest,
    }),
  ],
  providers: [
    McpToolAccessGuard,
    PackagesTools,
    TemplatesTools,
    GalleriesTools,
  ],
})
export class McpServerModule {}
