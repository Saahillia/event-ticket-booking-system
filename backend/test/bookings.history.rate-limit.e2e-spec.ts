import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import { ValidationPipe } from '@nestjs/common';
import { Role } from '@prisma/client';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const originalEnvironment = {
  JWT_SECRET: process.env.JWT_SECRET,
  BOOKING_HISTORY_RATE_LIMIT: process.env.BOOKING_HISTORY_RATE_LIMIT,
  BOOKING_HISTORY_RATE_TTL_MS: process.env.BOOKING_HISTORY_RATE_TTL_MS,
};

describe('Booking history rate limit (HTTP)', () => {
  let app: INestApplication<App>;
  let token: string;

  beforeAll(async () => {
    process.env.JWT_SECRET = 'p4-history-throttle-secret-more-than-32-bytes';
    process.env.BOOKING_HISTORY_RATE_LIMIT = '2';
    process.env.BOOKING_HISTORY_RATE_TTL_MS = '60000';

    const transaction = {
      booking: {
        count: vi.fn().mockResolvedValue(0),
        findMany: vi.fn().mockResolvedValue([]),
      },
    };
    const prisma = {
      $transaction: vi.fn(
        async (work: (tx: typeof transaction) => Promise<unknown>) =>
          work(transaction),
      ),
    };

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
    token = await app.get(JwtService).signAsync({
      sub: '00000000-0000-4000-8000-000000000001',
      email: 'attendee@example.test',
      role: Role.ATTENDEE,
    });
  });

  afterAll(async () => {
    await app?.close();
    restoreEnvironment('JWT_SECRET', originalEnvironment.JWT_SECRET);
    restoreEnvironment(
      'BOOKING_HISTORY_RATE_LIMIT',
      originalEnvironment.BOOKING_HISTORY_RATE_LIMIT,
    );
    restoreEnvironment(
      'BOOKING_HISTORY_RATE_TTL_MS',
      originalEnvironment.BOOKING_HISTORY_RATE_TTL_MS,
    );
  });

  it('returns 429 and Retry-After after the configured private-read limit', async () => {
    const server = request(app.getHttpServer());

    await server
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    await server
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    const limited = await server
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(429);

    expect(Number(limited.headers['retry-after'])).toBeGreaterThan(0);
  });
});

function restoreEnvironment(name: string, value: string | undefined) {
  if (value === undefined) {
    delete process.env[name];
  } else {
    process.env[name] = value;
  }
}
