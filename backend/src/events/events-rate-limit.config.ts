import {
  MAX_RATE_LIMIT_TTL_MS,
  readPositiveInteger,
  type RateLimitEnvironment,
} from '../http/rate-limit.config.js';

export interface EventRateLimitConfig {
  limit: number;
  ttlMs: number;
}

export function getPublicEventRateLimitConfig(
  env: RateLimitEnvironment = process.env,
): EventRateLimitConfig {
  return {
    limit: readPositiveInteger(env, 'EVENT_PUBLIC_RATE_LIMIT', 60),
    ttlMs: readPositiveInteger(
      env,
      'EVENT_PUBLIC_RATE_TTL_MS',
      900_000,
      MAX_RATE_LIMIT_TTL_MS,
    ),
  };
}

export function getEventRateLimitConfig(
  env: RateLimitEnvironment = process.env,
): EventRateLimitConfig {
  return {
    limit: readPositiveInteger(env, 'EVENT_MUTATION_RATE_LIMIT', 30),
    ttlMs: readPositiveInteger(
      env,
      'EVENT_MUTATION_RATE_TTL_MS',
      900_000,
      MAX_RATE_LIMIT_TTL_MS,
    ),
  };
}
