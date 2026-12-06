import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { AuthUser } from '../strategies/jwt.strategy.js';

// Mengambil data user dari token (diisi JwtStrategy) di parameter controller.
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthUser => {
    const request = context.switchToHttp().getRequest<{ user: AuthUser }>();
    return request.user;
  },
);
