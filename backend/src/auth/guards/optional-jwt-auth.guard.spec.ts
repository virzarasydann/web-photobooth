import { type ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { describe, expect, it, vi } from 'vitest';
import { IS_OPTIONAL_PUBLIC_KEY } from '../decorators/optional-public.decorator.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { OptionalJwtAuthGuard } from './optional-jwt-auth.guard.js';

function createHttpContext(headers: Record<string, string | undefined> = {}) {
  return {
    getType: () => 'http',
    getHandler: () => () => undefined,
    getClass: () => class TestController {},
    switchToHttp: () => ({
      getRequest: () => ({ headers }),
    }),
  } as unknown as ExecutionContext;
}

describe('OptionalJwtAuthGuard', () => {
  it('allows guest requests when no Authorization header is sent', () => {
    const guard = new OptionalJwtAuthGuard();
    const superSpy = vi.spyOn(
      Object.getPrototypeOf(OptionalJwtAuthGuard.prototype),
      'canActivate',
    );

    const allowed = guard.canActivate(createHttpContext({}));

    expect(allowed).toBe(true);
    expect(superSpy).not.toHaveBeenCalled();
    superSpy.mockRestore();
  });

  it('delegates to passport JWT validation when an Authorization header is present', () => {
    const guard = new OptionalJwtAuthGuard();
    const superSpy = vi
      .spyOn(
        Object.getPrototypeOf(OptionalJwtAuthGuard.prototype),
        'canActivate',
      )
      .mockReturnValue(true);

    const allowed = guard.canActivate(
      createHttpContext({ authorization: 'Bearer valid.jwt.token' }),
    );

    expect(allowed).toBe(true);
    expect(superSpy).toHaveBeenCalledTimes(1);
    superSpy.mockRestore();
  });

  it('returns the authenticated user when passport succeeds', () => {
    const guard = new OptionalJwtAuthGuard();
    const user = { id: 'user-1', role: 'User' };

    expect(guard.handleRequest(null, user)).toEqual(user);
  });

  it('throws 401 Unauthorized when token is invalid or expired instead of falling back to guest', () => {
    const guard = new OptionalJwtAuthGuard();

    expect(() => guard.handleRequest(null, false)).toThrow(
      UnauthorizedException,
    );
    expect(() =>
      guard.handleRequest(new Error('jwt expired'), false),
    ).toThrow(UnauthorizedException);
  });
});

describe('JwtAuthGuard @OptionalPublic() integration', () => {
  it('allows guest requests without Authorization header on @OptionalPublic() routes', () => {
    const reflector = {
      getAllAndOverride: vi.fn((key: string) => key === IS_OPTIONAL_PUBLIC_KEY),
    } as unknown as Reflector;
    const guard = new JwtAuthGuard(reflector);
    const superSpy = vi.spyOn(
      Object.getPrototypeOf(JwtAuthGuard.prototype),
      'canActivate',
    );

    expect(guard.canActivate(createHttpContext({}))).toBe(true);
    expect(superSpy).not.toHaveBeenCalled();
    superSpy.mockRestore();
  });

  it('validates JWT via passport when Authorization header is sent on @OptionalPublic() routes', () => {
    const reflector = {
      getAllAndOverride: vi.fn((key: string) => key === IS_OPTIONAL_PUBLIC_KEY),
    } as unknown as Reflector;
    const guard = new JwtAuthGuard(reflector);
    const superSpy = vi
      .spyOn(Object.getPrototypeOf(JwtAuthGuard.prototype), 'canActivate')
      .mockReturnValue(true);

    expect(
      guard.canActivate(
        createHttpContext({ authorization: 'Bearer bad-or-valid' }),
      ),
    ).toBe(true);
    expect(superSpy).toHaveBeenCalledTimes(1);
    superSpy.mockRestore();
  });
});
