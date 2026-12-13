import {
  MAX_RATE_LIMIT_TTL_MS,
  readPositiveInteger,
  type RateLimitEnvironment,
} from '../http/rate-limit.config.js';

export interface BookingRateLimitConfig {
  limit: number;
  ttlMs: number;
}

export interface BookingHistoryRateLimitConfig {
  limit: number;
  ttlMs: number;
}

export function getBookingRateLimitConfig(
  env: RateLimitEnvironment = process.env,
): BookingRateLimitConfig {
  return {
    limit: readPositiveInteger(env, 'BOOKING_RATE_LIMIT', 10),
    ttlMs: readPositiveInteger(
      env,
      'BOOKING_RATE_TTL_MS',
      900_000,
      MAX_RATE_LIMIT_TTL_MS,
    ),
  };
}

export function getBookingHistoryRateLimitConfig(
  env: RateLimitEnvironment = process.env,
): BookingHistoryRateLimitConfig {
  return {
    limit: readPositiveInteger(env, 'BOOKING_HISTORY_RATE_LIMIT', 60),
    ttlMs: readPositiveInteger(
      env,
      'BOOKING_HISTORY_RATE_TTL_MS',
      900_000,
      MAX_RATE_LIMIT_TTL_MS,
    ),
  };
}
