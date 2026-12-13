import { randomUUID } from 'node:crypto';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import { ValidationPipe } from '@nestjs/common';
import { BookingStatus, Prisma, Role } from '@prisma/client';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const originalJwtSecret = process.env.JWT_SECRET;
const originalBookingRateLimit = process.env.BOOKING_RATE_LIMIT;
const originalBookingRateTtl = process.env.BOOKING_RATE_TTL_MS;

describe('Booking rate limit (e2e)', () => {
  let app: INestApplication<App>;
  let attendeeToken: string;
  const eventId = randomUUID();
  const bookedAt = new Date();
  const fakePrismaService = {
    $transaction: vi.fn(
      async (work: (tx: typeof transaction) => Promise<unknown>) =>
        work(transaction),
    ),
  };
  const transaction = {
    event: {
      updateManyAndReturn: vi.fn().mockResolvedValue([
        {
          id: eventId,
          name: 'Rate Limited Event',
          startsAt: new Date(Date.now() + 60 * 60_000),
          isArchived: false,
          ticketPrice: new Prisma.Decimal('20.00'),
        },
      ]),
    },
    booking: {
      create: vi.fn().mockResolvedValue({
        id: randomUUID(),
        eventId,
        ticketCount: 1,
        unitPriceAtBooking: new Prisma.Decimal('20.00'),
        totalPrice: new Prisma.Decimal('20.00'),
        status: BookingStatus.CONFIRMED,
        bookedAt,
      }),
    },
  };

  beforeAll(async () => {
    process.env.JWT_SECRET = 'p4-booking-rate-test-secret-more-than-32-bytes';
    process.env.BOOKING_RATE_LIMIT = '1';
    process.env.BOOKING_RATE_TTL_MS = '60000';

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(fakePrismaService)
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
    attendeeToken = await app.get(JwtService).signAsync({
      sub: randomUUID(),
      email: 'attendee@example.test',
      role: Role.ATTENDEE,
    });
  });

  afterAll(async () => {
    await app?.close();
    restoreEnvironment('JWT_SECRET', originalJwtSecret);
    restoreEnvironment('BOOKING_RATE_LIMIT', originalBookingRateLimit);
    restoreEnvironment('BOOKING_RATE_TTL_MS', originalBookingRateTtl);
  });

  it('returns 429 with Retry-After after the configured booking write limit', async () => {
    const server = request(app.getHttpServer());
    const body = { tickets: 1 };

    await server
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${attendeeToken}`)
      .send(body)
      .expect(201);

    const limited = await server
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${attendeeToken}`)
      .set('X-Forwarded-For', '203.0.113.99')
      .send(body)
      .expect(429);

    expect(Number(limited.headers['retry-after'])).toBeGreaterThan(0);
    expect(limited.body.message).toBe(
      'Too many booking requests. Please try again later.',
    );
  });
});

function restoreEnvironment(name: string, value: string | undefined) {
  if (value === undefined) {
    delete process.env[name];
  } else {
    process.env[name] = value;
  }
}
