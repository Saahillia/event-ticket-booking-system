import { describe, expect, it } from 'vitest';
import { createJwtOptions } from './jwt-config.js';

describe('createJwtOptions', () => {
  it('rejects a missing signing secret', () => {
    expect(() => createJwtOptions(undefined)).toThrow('JWT_SECRET');
  });

  it('rejects a signing secret shorter than 32 bytes', () => {
    expect(() => createJwtOptions('too-short')).toThrow('JWT_SECRET');
  });

  it('configures a short-lived HS256 token with fixed issuer and audience', () => {
    const options = createJwtOptions('x'.repeat(32));

    expect(options.signOptions).toMatchObject({
      algorithm: 'HS256',
      audience: 'event-ticket-booking-client',
      expiresIn: '1h',
      issuer: 'event-ticket-booking-api',
    });
    expect(options.verifyOptions).toMatchObject({
      algorithms: ['HS256'],
      audience: 'event-ticket-booking-client',
      issuer: 'event-ticket-booking-api',
    });
  });
});
