export interface AuthRateLimitPolicy {
  limit: number;
  ttlMs: number;
}

export interface AuthRateLimitConfig {
  register: AuthRateLimitPolicy;
  login: AuthRateLimitPolicy;
}

type Environment = Readonly<Record<string, string | undefined>>;

const MAX_TTL_MS = 2_147_483_647;

function readPositiveInteger(
  env: Environment,
  name: string,
  defaultValue: number,
  maxValue = Number.MAX_SAFE_INTEGER,
): number {
  const rawValue = env[name];
  if (rawValue === undefined) {
    return defaultValue;
  }

  if (!/^\d+$/.test(rawValue)) {
    throw new Error(
      `${name} must be a positive integer no greater than ${maxValue}.`,
    );
  }

  const value = Number(rawValue);
  if (!Number.isSafeInteger(value) || value <= 0 || value > maxValue) {
    throw new Error(
      `${name} must be a positive integer no greater than ${maxValue}.`,
    );
  }

  return value;
}

export function getAuthRateLimitConfig(
  env: Environment = process.env,
): AuthRateLimitConfig {
  return {
    register: {
      limit: readPositiveInteger(env, 'AUTH_REGISTER_RATE_LIMIT', 5),
      ttlMs: readPositiveInteger(
        env,
        'AUTH_REGISTER_RATE_TTL_MS',
        900_000,
        MAX_TTL_MS,
      ),
    },
    login: {
      limit: readPositiveInteger(env, 'AUTH_LOGIN_RATE_LIMIT', 10),
      ttlMs: readPositiveInteger(
        env,
        'AUTH_LOGIN_RATE_TTL_MS',
        900_000,
        MAX_TTL_MS,
      ),
    },
  };
}
