import { createHash } from 'node:crypto';
import { isIP } from 'node:net';
import { normalizeIp, ThrottlerStorageService } from '@nestjs/throttler';
import type {
  ThrottlerGetTrackerFunction,
  ThrottlerStorage,
} from '@nestjs/throttler';
import { PrismaService } from '../prisma/prisma.service.js';

type RateLimitStorageMode = 'memory' | 'postgres';

interface CounterRow {
  totalHits: number;
  expiresAt: Date;
  blockedUntil: Date | null;
  now: Date;
}

type ThrottlerStorageRecord = Awaited<
  ReturnType<ThrottlerStorage['increment']>
>;

export const getRateLimitTracker: ThrottlerGetTrackerFunction = (request) => {
  if (process.env.VERCEL === '1') {
    const headers = request.headers as Record<
      string,
      string | string[] | undefined
    >;
    const forwardedFor = headers['x-vercel-forwarded-for'];
    const forwardedIp = (Array.isArray(forwardedFor)
      ? forwardedFor[0]
      : forwardedFor
    )
      ?.split(',')[0]
      ?.trim();

    return forwardedIp && isIP(forwardedIp) > 0
      ? normalizeIp(forwardedIp)
      : 'vercel-client-ip-unavailable';
  }

  const ip = typeof request.ip === 'string' ? request.ip : undefined;
  const socket = request.socket as
    | { remoteAddress?: string | null }
    | undefined;
  return normalizeIp(ip || socket?.remoteAddress || 'unknown');
};

export function getRateLimitStorageMode(
  env: NodeJS.ProcessEnv = process.env,
): RateLimitStorageMode {
  const configured = env.RATE_LIMIT_STORAGE;
  if (env.NODE_ENV === 'production' && configured !== 'postgres') {
    throw new Error(
      'RATE_LIMIT_STORAGE=postgres is required in production deployments.',
    );
  }
  if (configured === undefined || configured === 'memory') {
    return 'memory';
  }
  if (configured === 'postgres') {
    return 'postgres';
  }
  throw new Error('RATE_LIMIT_STORAGE must be memory or postgres.');
}

export function createRateLimitStorage(
  prisma: PrismaService,
  mode = getRateLimitStorageMode(),
): ThrottlerStorage {
  return mode === 'postgres'
    ? new PostgresThrottlerStorage(prisma)
    : new ThrottlerStorageService();
}

export class PostgresThrottlerStorage implements ThrottlerStorage {
  private lastCleanupAt = 0;

  constructor(private readonly prisma: PrismaService) {}

  async increment(
    key: string,
    ttl: number,
    limit: number,
    blockDuration: number,
    _throttlerName: string,
  ): Promise<ThrottlerStorageRecord> {
    const storageKey = createHash('sha256').update(key).digest('hex');
    const [counter] = await this.prisma.$queryRaw<CounterRow[]>`
      INSERT INTO rate_limit_counters (key, total_hits, expires_at, blocked_until)
      VALUES (
        ${storageKey},
        1,
        clock_timestamp() + (${ttl} * INTERVAL '1 millisecond'),
        NULL
      )
      ON CONFLICT (key) DO UPDATE SET
        total_hits = CASE
          WHEN rate_limit_counters.expires_at <= clock_timestamp() THEN 1
          ELSE rate_limit_counters.total_hits + 1
        END,
        expires_at = CASE
          WHEN rate_limit_counters.expires_at <= clock_timestamp()
            THEN clock_timestamp() + (${ttl} * INTERVAL '1 millisecond')
          ELSE rate_limit_counters.expires_at
        END,
        blocked_until = CASE
          WHEN rate_limit_counters.expires_at <= clock_timestamp() THEN NULL
          WHEN rate_limit_counters.blocked_until > clock_timestamp()
            THEN rate_limit_counters.blocked_until
          WHEN rate_limit_counters.total_hits + 1 > ${limit}
            THEN clock_timestamp() + (${blockDuration} * INTERVAL '1 millisecond')
          ELSE NULL
        END
      RETURNING total_hits AS "totalHits", expires_at AS "expiresAt",
        blocked_until AS "blockedUntil", clock_timestamp() AS "now"
    `;

    if (!counter) {
      throw new Error('Rate-limit storage did not return its updated counter.');
    }

    await this.pruneExpiredCountersOccasionally();

    const timeToExpire = Math.max(
      0,
      Math.ceil((counter.expiresAt.getTime() - counter.now.getTime()) / 1_000),
    );
    const timeToBlockExpire = counter.blockedUntil
      ? Math.max(
          0,
          Math.ceil(
            (counter.blockedUntil.getTime() - counter.now.getTime()) / 1_000,
          ),
        )
      : 0;

    return {
      totalHits: counter.totalHits,
      timeToExpire,
      isBlocked: timeToBlockExpire > 0,
      timeToBlockExpire,
    };
  }

  private async pruneExpiredCountersOccasionally(): Promise<void> {
    const now = Date.now();
    if (now - this.lastCleanupAt < 60_000 || Math.random() >= 0.01) {
      return;
    }
    this.lastCleanupAt = now;
    await this.prisma.$executeRaw`
      WITH expired AS (
        SELECT key
        FROM rate_limit_counters
        WHERE expires_at <= clock_timestamp() - INTERVAL '1 minute'
          AND (blocked_until IS NULL OR blocked_until <= clock_timestamp())
        ORDER BY expires_at
        LIMIT 500
      )
      DELETE FROM rate_limit_counters AS counters
      USING expired
      WHERE counters.key = expired.key
    `;
  }
}
