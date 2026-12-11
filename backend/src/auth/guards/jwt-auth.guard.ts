import { Injectable, CanActivate, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Role } from '@prisma/client';
import type { JwtPayload } from '../auth.service.js';
import type { AuthenticatedRequest } from '../auth.types.js';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly jwtService: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authHeader = request.headers.authorization;

    const [scheme, token, ...extra] = authHeader?.trim().split(/\s+/) ?? [];
    if (scheme?.toLowerCase() !== 'bearer' || !token || extra.length > 0) {
      throw new UnauthorizedException('Missing or malformed authorization token.');
    }

    try {
      const payload = await this.jwtService.verifyAsync<Record<string, unknown>>(token);
      if (!isJwtPayload(payload)) {
        throw new UnauthorizedException();
      }

      request.user = payload;
      return true;
    } catch {
      throw new UnauthorizedException('Invalid or expired authentication token.');
    }
  }
}

function isJwtPayload(payload: unknown): payload is JwtPayload {
  return (
    typeof payload === 'object' &&
    payload !== null &&
    'sub' in payload &&
    typeof payload.sub === 'string' &&
    payload.sub.length > 0 &&
    'email' in payload &&
    typeof payload.email === 'string' &&
    payload.email.length > 0 &&
    'role' in payload &&
    (payload.role === Role.ATTENDEE || payload.role === Role.ADMIN)
  );
}
