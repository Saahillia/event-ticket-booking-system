export type RateLimitEnvironment = Readonly<Record<string, string | undefined>>;

export const MAX_RATE_LIMIT_TTL_MS = 2_147_483_647;

export function readPositiveInteger(
  env: RateLimitEnvironment,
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
