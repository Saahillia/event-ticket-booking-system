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

describe('My bookings and cancellation (HTTP)', () => {
  let app: INestApplication<App>;
  let attendeeToken: string;
  let adminToken: string;

  const attendeeId = randomUUID();
  const eventId = randomUUID();
  const bookingId = randomUUID();
  const bookedAt = new Date('2026-12-11T12:00:00.000Z');
  const startsAt = new Date('2027-01-01T12:00:00.000Z');
  const transaction = {
    booking: {
      count: vi.fn().mockResolvedValue(1),
      findFirst: vi.fn(),
      findMany: vi.fn().mockResolvedValue([
        {
          id: bookingId,
          eventId,
          ticketCount: 2,
          unitPriceAtBooking: new Prisma.Decimal('19.99'),
          totalPrice: new Prisma.Decimal('39.98'),
          status: BookingStatus.CONFIRMED,
          bookedAt,
          cancelledAt: null,
          event: {
            name: 'Integration Event',
            startsAt,
            venue: 'Integration Venue',
          },
        },
      ]),
      updateMany: vi.fn(),
    },
    event: {
      updateMany: vi.fn(),
      findUnique: vi.fn(),
    },
  };
  const fakePrismaService = {
    $transaction: vi.fn(
      async (work: (tx: typeof transaction) => Promise<unknown>) =>
        work(transaction),
    ),
  };

  beforeAll(async () => {
    process.env.JWT_SECRET = 'p4-history-test-secret-more-than-32-bytes';
    process.env.BOOKING_RATE_LIMIT = '100';
    process.env.BOOKING_RATE_TTL_MS = '900000';

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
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
    transaction.booking.count.mockResolvedValue(1);
    transaction.booking.findMany.mockResolvedValue([
      {
        id: bookingId,
        eventId,
        ticketCount: 2,
        unitPriceAtBooking: new Prisma.Decimal('19.99'),
        totalPrice: new Prisma.Decimal('39.98'),
        status: BookingStatus.CONFIRMED,
        bookedAt,
        cancelledAt: null,
        event: {
          name: 'Integration Event',
          startsAt,
          venue: 'Integration Venue',
        },
      },
    ]);
    transaction.booking.findFirst.mockResolvedValue({
      id: bookingId,
      userId: attendeeId,
      eventId,
      ticketCount: 2,
      status: BookingStatus.CONFIRMED,
      event: { startsAt },
    });
    transaction.booking.updateMany.mockResolvedValue({ count: 1 });
    transaction.event.updateMany.mockResolvedValue({ count: 1 });
    transaction.event.findUnique.mockResolvedValue({ startsAt });
  });

  afterAll(async () => {
    await app?.close();
    restoreEnvironment('JWT_SECRET', originalJwtSecret);
    restoreEnvironment('BOOKING_RATE_LIMIT', originalBookingRateLimit);
    restoreEnvironment('BOOKING_RATE_TTL_MS', originalBookingRateTtl);
  });

  it('returns only the caller’s bookings in a bounded newest-first page', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/bookings/me?page=1&limit=20')
      .set('Authorization', `Bearer ${attendeeToken}`)
      .expect(200);

    expect(response.body).toEqual({
      data: [
        {
          id: bookingId,
          eventId,
          eventName: 'Integration Event',
          eventStartsAt: startsAt.toISOString(),
          venue: 'Integration Venue',
          ticketCount: 2,
          unitPriceAtBooking: '19.99',
          totalPrice: '39.98',
          status: 'CONFIRMED',
          bookedAt: bookedAt.toISOString(),
          cancelledAt: null,
        },
      ],
      meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });
    expect(transaction.booking.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: attendeeId },
        orderBy: [{ bookedAt: 'desc' }, { id: 'desc' }],
        skip: 0,
        take: 20,
      }),
    );
  });

  it('cancels an eligible owned booking and restores inventory', async () => {
    const response = await request(app.getHttpServer())
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${attendeeToken}`)
      .expect(200);

    expect(response.body).toMatchObject({
      id: bookingId,
      status: 'CANCELLED',
      message: 'Booking successfully cancelled. Tickets returned to inventory.',
    });
    expect(response.body.cancelledAt).toEqual(expect.any(String));
    expect(transaction.booking.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: bookingId, userId: attendeeId, status: 'CONFIRMED' },
      }),
    );
    expect(transaction.event.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: eventId }),
        data: { availableTickets: { increment: 2 } },
      }),
    );
  });

  it('returns the same 404 for a missing or non-owned booking', async () => {
    transaction.booking.findFirst.mockResolvedValueOnce(null);

    await request(app.getHttpServer())
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${attendeeToken}`)
      .expect(404);

    expect(transaction.booking.updateMany).not.toHaveBeenCalled();
    expect(transaction.event.updateMany).not.toHaveBeenCalled();
  });

  it('requires an attendee role for history and cancellation', async () => {
    const server = request(app.getHttpServer());
    await server.get('/api/bookings/me').expect(401);
    await server
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(403);
    await server
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(403);

    expect(fakePrismaService.$transaction).not.toHaveBeenCalled();
  });

  it.each(['page=0', 'page=10001', 'limit=51', 'limit=1.5', 'ownerId=other']) (
    'rejects invalid or non-allowlisted history query %s',
    async (query) => {
      await request(app.getHttpServer())
        .get(`/api/bookings/me?${query}`)
        .set('Authorization', `Bearer ${attendeeToken}`)
        .expect(400);

      expect(fakePrismaService.$transaction).not.toHaveBeenCalled();
    },
  );

  it('rejects a second cancellation without restoring inventory again', async () => {
    transaction.booking.findFirst.mockResolvedValueOnce({
      id: bookingId,
      eventId,
      ticketCount: 2,
      status: BookingStatus.CANCELLED,
      event: { startsAt },
    });

    await request(app.getHttpServer())
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${attendeeToken}`)
      .expect(400);

    expect(transaction.booking.updateMany).not.toHaveBeenCalled();
    expect(transaction.event.updateMany).not.toHaveBeenCalled();
  });

  it('rejects cancellation after event start without changing state or inventory', async () => {
    transaction.booking.findFirst.mockResolvedValueOnce({
      id: bookingId,
      eventId,
      ticketCount: 2,
      status: BookingStatus.CONFIRMED,
      event: { startsAt: new Date(Date.now() - 1_000) },
    });

    await request(app.getHttpServer())
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${attendeeToken}`)
      .expect(400);

    expect(transaction.booking.updateMany).not.toHaveBeenCalled();
    expect(transaction.event.updateMany).not.toHaveBeenCalled();
  });

  it('fails safely if restoration would exceed PostgreSQL integer inventory', async () => {
    transaction.event.updateMany.mockResolvedValueOnce({ count: 0 });

    await request(app.getHttpServer())
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${attendeeToken}`)
      .expect(409);

    expect(transaction.booking.updateMany).toHaveBeenCalledOnce();
    expect(transaction.event.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: eventId } }),
    );
  });
})

function restoreEnvironment(name: string, value: string | undefined) {
  if (value === undefined) {
    delete process.env[name];
  } else {
    process.env[name] = value;
  }
}
