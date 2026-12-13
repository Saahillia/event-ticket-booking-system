import { createHash, randomUUID } from 'node:crypto';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { PostgresThrottlerStorage } from '../src/http/rate-limit-storage.js';

describe('shared rate-limit counters (PostgreSQL integration)', () => {
  let prisma: PrismaService;
  let storageA: PostgresThrottlerStorage;
  let storageB: PostgresThrottlerStorage;
  const generatedKeys: string[] = [];

  beforeAll(() => {
    let databaseUrl: URL;
    try {
      databaseUrl = new URL(process.env.DATABASE_URL ?? '');
    } catch {
      throw new Error('Rate-limit integration requires a test DATABASE_URL.');
    }

    if (
      !['127.0.0.1', 'localhost', '::1'].includes(databaseUrl.hostname) ||
      databaseUrl.port !== '55432' ||
      decodeURIComponent(databaseUrl.pathname.slice(1)) !==
        'event_booking_test' ||
      databaseUrl.username !== 'event_booking_test'
    ) {
      throw new Error(
        'Refusing rate-limit integration outside event_booking_test on loopback port 55432.',
      );
    }

    prisma = new PrismaService();
    storageA = new PostgresThrottlerStorage(prisma);
    storageB = new PostgresThrottlerStorage(prisma);
  });

  afterEach(async () => {
    if (generatedKeys.length > 0) {
      await prisma.rateLimitCounter.deleteMany({
        where: { key: { in: generatedKeys.splice(0) } },
      });
    }
  });

  afterAll(async () => {
    await prisma?.onModuleDestroy();
  });

  it('atomically shares concurrent increments across storage instances and expires counters', async () => {
    const key = `integration-${randomUUID()}`;
    generatedKeys.push(createHash('sha256').update(key).digest('hex'));

    const increments = await Promise.all(
      Array.from({ length: 12 }, (_, index) =>
        (index % 2 === 0 ? storageA : storageB).increment(
          key,
          5_000,
          5,
          5_000,
          'integration',
        ),
      ),
    );

    expect(increments.map(({ totalHits }) => totalHits).sort((a, b) => a - b))
      .toEqual(Array.from({ length: 12 }, (_, index) => index + 1));
    expect(increments.filter(({ isBlocked }) => !isBlocked)).toHaveLength(5);
    expect(increments.filter(({ isBlocked }) => isBlocked)).toHaveLength(7);

    const expiringKey = `expiration-${randomUUID()}`;
    generatedKeys.push(
      createHash('sha256').update(expiringKey).digest('hex'),
    );
    await storageA.increment(expiringKey, 80, 1, 80, 'integration');
    await storageB.increment(expiringKey, 80, 1, 80, 'integration');
    await new Promise((resolve) => setTimeout(resolve, 120));
    const reset = await storageB.increment(expiringKey, 80, 1, 80, 'integration');

    expect(reset.totalHits).toBe(1);
    expect(reset.isBlocked).toBe(false);
  });
});
