import { describe, expect, it } from 'vitest';
import { getAuthRateLimitConfig } from './auth-rate-limit.config.js';

describe('getAuthRateLimitConfig', () => {
  it('uses the approved registration and login defaults', () => {
    expect(getAuthRateLimitConfig({})).toEqual({
      register: { limit: 5, ttlMs: 900_000 },
      login: { limit: 10, ttlMs: 900_000 },
    });
  });

  it('accepts positive integer overrides for each route', () => {
    expect(
      getAuthRateLimitConfig({
        AUTH_REGISTER_RATE_LIMIT: '7',
        AUTH_REGISTER_RATE_TTL_MS: '60000',
        AUTH_LOGIN_RATE_LIMIT: '12',
        AUTH_LOGIN_RATE_TTL_MS: '120000',
      }),
    ).toEqual({
      register: { limit: 7, ttlMs: 60_000 },
      login: { limit: 12, ttlMs: 120_000 },
    });
  });

  it.each([
    ['AUTH_REGISTER_RATE_LIMIT', '0'],
    ['AUTH_LOGIN_RATE_LIMIT', '-1'],
    ['AUTH_REGISTER_RATE_TTL_MS', '1.5'],
    ['AUTH_LOGIN_RATE_TTL_MS', '2147483648'],
    ['AUTH_LOGIN_RATE_LIMIT', '9007199254740992'],
    ['AUTH_REGISTER_RATE_LIMIT', '1e2'],
    ['AUTH_REGISTER_RATE_LIMIT', ''],
  ])('rejects invalid %s values', (name, value) => {
    expect(() => getAuthRateLimitConfig({ [name]: value })).toThrow(
      `${name} must be a positive integer`,
    );
  });
});
