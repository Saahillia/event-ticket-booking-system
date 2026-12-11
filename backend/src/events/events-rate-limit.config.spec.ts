import {
  getEventRateLimitConfig,
  getPublicEventRateLimitConfig,
} from './events-rate-limit.config.js';

describe('getEventRateLimitConfig', () => {
  it('uses the documented defaults', () => {
    expect(getEventRateLimitConfig({})).toEqual({
      limit: 30,
      ttlMs: 900_000,
    });
  });

  it('accepts valid positive integer overrides', () => {
    expect(
      getEventRateLimitConfig({
        EVENT_MUTATION_RATE_LIMIT: '12',
        EVENT_MUTATION_RATE_TTL_MS: '60000',
      }),
    ).toEqual({ limit: 12, ttlMs: 60_000 });
  });

  it.each(['0', '-1', '1.5', 'abc', '9007199254740992'])(
    'rejects invalid rate limits (%s)',
    (value) => {
      expect(() =>
        getEventRateLimitConfig({ EVENT_MUTATION_RATE_LIMIT: value }),
      ).toThrow('EVENT_MUTATION_RATE_LIMIT must be a positive integer');
    },
  );

  it('rejects a TTL beyond the throttler maximum', () => {
    expect(() =>
      getEventRateLimitConfig({
        EVENT_MUTATION_RATE_TTL_MS: '2147483648',
      }),
    ).toThrow('EVENT_MUTATION_RATE_TTL_MS must be a positive integer');
  });
});

describe('getPublicEventRateLimitConfig', () => {
  it('uses the public-read defaults', () => {
    expect(getPublicEventRateLimitConfig({})).toEqual({
      limit: 60,
      ttlMs: 900_000,
    });
  });

  it('accepts valid positive integer overrides', () => {
    expect(
      getPublicEventRateLimitConfig({
        EVENT_PUBLIC_RATE_LIMIT: '12',
        EVENT_PUBLIC_RATE_TTL_MS: '60000',
      }),
    ).toEqual({ limit: 12, ttlMs: 60_000 });
  });

  it.each(['0', '-1', '1.5', 'abc', '9007199254740992'])(
    'rejects invalid public rate limits (%s)',
    (value) => {
      expect(() =>
        getPublicEventRateLimitConfig({ EVENT_PUBLIC_RATE_LIMIT: value }),
      ).toThrow('EVENT_PUBLIC_RATE_LIMIT must be a positive integer');
    },
  );
});
