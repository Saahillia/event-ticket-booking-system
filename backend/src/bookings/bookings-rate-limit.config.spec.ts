import {
  getBookingHistoryRateLimitConfig,
  getBookingRateLimitConfig,
} from './bookings-rate-limit.config.js';

describe('getBookingRateLimitConfig', () => {
  it('uses the independent booking write defaults', () => {
    expect(getBookingRateLimitConfig({})).toEqual({
      limit: 10,
      ttlMs: 900_000,
    });
  });

  it('accepts positive bounded environment overrides', () => {
    expect(
      getBookingRateLimitConfig({
        BOOKING_RATE_LIMIT: '7',
        BOOKING_RATE_TTL_MS: '60000',
      }),
    ).toEqual({ limit: 7, ttlMs: 60_000 });
  });

  it.each(['0', '-1', '1.5', 'many'])(
    'rejects invalid rate limits: %s',
    (value) => {
      expect(() =>
        getBookingRateLimitConfig({ BOOKING_RATE_LIMIT: value }),
      ).toThrow('BOOKING_RATE_LIMIT must be a positive integer');
    },
  );
});

describe('getBookingHistoryRateLimitConfig', () => {
  it('uses an independent 60 requests per 15 minute default', () => {
    expect(getBookingHistoryRateLimitConfig({})).toEqual({
      limit: 60,
      ttlMs: 900_000,
    });
  });

  it('accepts positive bounded environment overrides', () => {
    expect(
      getBookingHistoryRateLimitConfig({
        BOOKING_HISTORY_RATE_LIMIT: '12',
        BOOKING_HISTORY_RATE_TTL_MS: '60000',
      }),
    ).toEqual({ limit: 12, ttlMs: 60_000 });
  });

  it.each(['0', '-1', '1.5', 'many'])(
    'rejects invalid history rate limits: %s',
    (value) => {
      expect(() =>
        getBookingHistoryRateLimitConfig({ BOOKING_HISTORY_RATE_LIMIT: value }),
      ).toThrow('BOOKING_HISTORY_RATE_LIMIT must be a positive integer');
    },
  );
});
