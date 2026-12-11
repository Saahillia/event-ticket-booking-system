import type { JwtModuleOptions } from '@nestjs/jwt';

export const JWT_ISSUER = 'event-ticket-booking-api';
export const JWT_AUDIENCE = 'event-ticket-booking-client';

export function createJwtOptions(secret: string | undefined): JwtModuleOptions {
  if (!secret || Buffer.byteLength(secret, 'utf8') < 32) {
    throw new Error('JWT_SECRET must be configured with at least 32 bytes.');
  }

  return {
    secret,
    signOptions: {
      algorithm: 'HS256',
      audience: JWT_AUDIENCE,
      expiresIn: '1h',
      issuer: JWT_ISSUER,
    },
    verifyOptions: {
      algorithms: ['HS256'],
      audience: JWT_AUDIENCE,
      issuer: JWT_ISSUER,
    },
  };
}
