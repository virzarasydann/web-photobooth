import {
  type ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator.js';
import { IS_OPTIONAL_PUBLIC_KEY } from '../decorators/optional-public.decorator.js';
import { hasAuthorizationHeader } from './optional-jwt-auth.guard.js';

// Dipasang global di AuthModule: semua endpoint wajib token,
// kecuali @Public() (tanpa cek token) atau @OptionalPublic() (cek token jika dikirim).
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {
    super();
  }

  canActivate(context: ExecutionContext) {
    // Pemanggilan tool MCP (tipe 'mcp') tidak dicek ulang di sini: request
    // POST /mcp sudah lewat guard ini di tingkat HTTP, dan hak akses tool
    // dicek McpToolAccessGuard. Endpoint REST tetap bertipe 'http'.
    if (context.getType<string>() === 'mcp') {
      return true;
    }

    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const isOptionalPublic = this.reflector.getAllAndOverride<boolean>(
      IS_OPTIONAL_PUBLIC_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (isOptionalPublic && !hasAuthorizationHeader(context)) {
      return true;
    }

    return super.canActivate(context);
  }

  // Token tidak ada, salah, atau kedaluwarsa → 401 dengan pesan yang jelas.
  handleRequest<TUser>(error: unknown, user: TUser | false): TUser {
    if (error || !user) {
      throw new UnauthorizedException(
        'Sesi tidak valid atau sudah berakhir, silakan login kembali',
      );
    }
    return user;
  }
}
