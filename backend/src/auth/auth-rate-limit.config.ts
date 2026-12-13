import {
  MAX_RATE_LIMIT_TTL_MS,
  readPositiveInteger,
  type RateLimitEnvironment,
} from '../http/rate-limit.config.js';

export interface AuthRateLimitPolicy {
  limit: number;
  ttlMs: number;
}

export interface AuthRateLimitConfig {
  register: AuthRateLimitPolicy;
  login: AuthRateLimitPolicy;
}

export function getAuthRateLimitConfig(
  env: RateLimitEnvironment = process.env,
): AuthRateLimitConfig {
  return {
    register: {
      limit: readPositiveInteger(env, 'AUTH_REGISTER_RATE_LIMIT', 5),
      ttlMs: readPositiveInteger(
        env,
        'AUTH_REGISTER_RATE_TTL_MS',
        900_000,
        MAX_RATE_LIMIT_TTL_MS,
      ),
    },
    login: {
      limit: readPositiveInteger(env, 'AUTH_LOGIN_RATE_LIMIT', 10),
      ttlMs: readPositiveInteger(
        env,
        'AUTH_LOGIN_RATE_TTL_MS',
        900_000,
        MAX_RATE_LIMIT_TTL_MS,
      ),
    },
  };
}
