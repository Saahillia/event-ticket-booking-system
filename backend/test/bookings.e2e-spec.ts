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

describe('Booking creation (HTTP)', () => {
  let app: INestApplication<App>;
  let attendeeToken: string;
  let adminToken: string;

  const eventId = randomUUID();
  const bookingId = randomUUID();
  const attendeeId = randomUUID();
  const bookedAt = new Date('2026-12-11T12:00:00.000Z');
  const reservedEvent = {
    id: eventId,
    name: 'Integration Event',
    startsAt: new Date('2027-01-01T12:00:00.000Z'),
    ticketPrice: new Prisma.Decimal('19.99'),
  };
  const transaction = {
    event: {
      updateManyAndReturn: vi.fn().mockResolvedValue([reservedEvent]),
    },
    booking: {
      create: vi.fn().mockResolvedValue({
        id: bookingId,
        eventId,
        ticketCount: 2,
        unitPriceAtBooking: new Prisma.Decimal('19.99'),
        totalPrice: new Prisma.Decimal('39.98'),
        status: BookingStatus.CONFIRMED,
        bookedAt,
      }),
    },
  };
  const fakePrismaService = {
    $transaction: vi.fn(
      async (work: (tx: typeof transaction) => Promise<unknown>) =>
        work(transaction),
    ),
  };

  beforeAll(async () => {
    process.env.JWT_SECRET = 'p4-bookings-test-secret-more-than-32-bytes';
    process.env.BOOKING_RATE_LIMIT = '100';
    process.env.BOOKING_RATE_TTL_MS = '900000';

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
      sub: attendeeId,
      email: 'attendee@example.test',
      role: Role.ATTENDEE,
    });
    adminToken = await app.get(JwtService).signAsync({
      sub: randomUUID(),
      email: 'admin@example.test',
      role: Role.ADMIN,
    });
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterAll(async () => {
    await app?.close();
    restoreEnvironment('JWT_SECRET', originalJwtSecret);
    restoreEnvironment('BOOKING_RATE_LIMIT', originalBookingRateLimit);
    restoreEnvironment('BOOKING_RATE_TTL_MS', originalBookingRateTtl);
  });

  it('requires an authenticated attendee and rejects administrator access', async () => {
    const server = request(app.getHttpServer());
    await server
      .post(`/api/events/${eventId}/book`)
      .send({ tickets: 2 })
      .expect(401);
    await server
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ tickets: 2 })
      .expect(403);

    expect(fakePrismaService.$transaction).not.toHaveBeenCalled();
  });

  it.each([
    { tickets: 0 },
    { tickets: 1.5 },
    { tickets: '2' },
    { tickets: 2_147_483_648 },
    { tickets: 2, userId: attendeeId },
  ])('rejects invalid booking bodies %#', async (body) => {
    await request(app.getHttpServer())
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${attendeeToken}`)
      .send(body)
      .expect(400);

    expect(fakePrismaService.$transaction).not.toHaveBeenCalled();
  });

  it('rejects malformed event identifiers before opening a transaction', async () => {
    await request(app.getHttpServer())
      .post('/api/events/not-a-uuid/book')
      .set('Authorization', `Bearer ${attendeeToken}`)
      .send({ tickets: 1 })
      .expect(400);

    expect(fakePrismaService.$transaction).not.toHaveBeenCalled();
  });

  it('creates an authenticated attendee booking with an exact price receipt', async () => {
    const response = await request(app.getHttpServer())
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${attendeeToken}`)
      .send({ tickets: 2 })
      .expect(201);

    expect(response.body).toEqual({
      id: bookingId,
      eventId,
      eventName: 'Integration Event',
      ticketCount: 2,
      unitPriceAtBooking: '19.99',
      totalPrice: '39.98',
      status: 'CONFIRMED',
      bookedAt: bookedAt.toISOString(),
    });
    expect(transaction.booking.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: attendeeId,
          eventId,
          ticketCount: 2,
        }),
      }),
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
