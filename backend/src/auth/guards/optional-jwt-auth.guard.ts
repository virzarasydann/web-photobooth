import {
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

export function hasAuthorizationHeader(context: ExecutionContext): boolean {
  const request = context
    .switchToHttp()
    .getRequest<{ headers?: { authorization?: string } }>();
  const authHeader = request?.headers?.authorization;
  return typeof authHeader === 'string' && authHeader.trim().length > 0;
}

// Guard JWT opsional:
// - Tanpa header Authorization -> lolos sebagai guest (request.user undefined)
// - Ada header Authorization & valid -> lolos dengan request.user terisi
// - Ada header Authorization tapi invalid/kedaluwarsa -> 401 Unauthorized
@Injectable()
export class OptionalJwtAuthGuard extends AuthGuard('jwt') {
  canActivate(context: ExecutionContext) {
    if (!hasAuthorizationHeader(context)) {
      return true;
    }
    return super.canActivate(context);
  }

  handleRequest<TUser>(error: unknown, user: TUser | false): TUser {
    if (error || !user) {
      throw new UnauthorizedException(
        'Sesi tidak valid atau sudah berakhir, silakan login kembali',
      );
    }
    return user;
  }
}
