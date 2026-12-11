import { describe, expect, it } from 'vitest';
import { getInitialAdminCredentials } from './seed-config.js';

describe('getInitialAdminCredentials', () => {
  it('requires explicit admin email and password values', () => {
    expect(() => getInitialAdminCredentials({})).toThrow('INITIAL_ADMIN_EMAIL');
    expect(() =>
      getInitialAdminCredentials({ INITIAL_ADMIN_EMAIL: 'admin@example.com' }),
    ).toThrow('INITIAL_ADMIN_PASSWORD');
  });

  it('normalizes the admin email without supplying a default identity', () => {
    expect(
      getInitialAdminCredentials({
        INITIAL_ADMIN_EMAIL: ' Admin@Example.com ',
        INITIAL_ADMIN_PASSWORD: 'provided-out-of-band',
      }),
    ).toEqual({
      email: 'admin@example.com',
      password: 'provided-out-of-band',
    });
  });
});
