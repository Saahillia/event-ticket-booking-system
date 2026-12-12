import { randomUUID } from 'node:crypto';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import { ValidationPipe } from '@nestjs/common';
import { Category, Prisma, Role } from '@prisma/client';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const originalJwtSecret = process.env.JWT_SECRET;
const originalBookingRateLimit = process.env.BOOKING_RATE_LIMIT;
const originalBookingRateTtl = process.env.BOOKING_RATE_TTL_MS;
const originalHistoryRateLimit = process.env.BOOKING_HISTORY_RATE_LIMIT;
const originalHistoryRateTtl = process.env.BOOKING_HISTORY_RATE_TTL_MS;

describe('Booking persistence (PostgreSQL integration)', () => {
  let app: INestApplication<App> | undefined;
  let prisma: PrismaService | undefined;
  let jwtService: JwtService | undefined;
  const eventIds: string[] = [];
  const bookingIds: string[] = [];
  const userIds: string[] = [];

  beforeAll(async () => {
    let databaseUrl: URL;
    try {
      databaseUrl = new URL(process.env.DATABASE_URL ?? '');
    } catch {
      throw new Error('Booking integration tests require a test DATABASE_URL.');
    }

    if (
      !['127.0.0.1', 'localhost', '::1'].includes(databaseUrl.hostname) ||
      databaseUrl.port !== '55432' ||
      decodeURIComponent(databaseUrl.pathname.slice(1)) !==
        'event_booking_test' ||
      databaseUrl.username !== 'event_booking_test'
    ) {
      throw new Error(
        'Refusing booking integration tests outside event_booking_test on loopback port 55432.',
      );
    }

    process.env.JWT_SECRET =
      'p4-bookings-integration-secret-more-than-32-bytes';
    process.env.BOOKING_RATE_LIMIT = '100';
    process.env.BOOKING_RATE_TTL_MS = '900000';
    process.env.BOOKING_HISTORY_RATE_LIMIT = '100';
    process.env.BOOKING_HISTORY_RATE_TTL_MS = '900000';

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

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
    prisma = app.get(PrismaService);
    jwtService = app.get(JwtService);
  });

  afterEach(async () => {
    if (bookingIds.length > 0) {
      await prisma!.booking.deleteMany({ where: { id: { in: bookingIds } } });
      bookingIds.length = 0;
    }
    if (eventIds.length > 0) {
      await prisma!.event.deleteMany({ where: { id: { in: eventIds } } });
      eventIds.length = 0;
    }
    if (userIds.length > 0) {
      await prisma!.user.deleteMany({ where: { id: { in: userIds } } });
      userIds.length = 0;
    }
  });

  afterAll(async () => {
    await app?.close();
    restoreEnvironment('JWT_SECRET', originalJwtSecret);
    restoreEnvironment('BOOKING_RATE_LIMIT', originalBookingRateLimit);
    restoreEnvironment('BOOKING_RATE_TTL_MS', originalBookingRateTtl);
    restoreEnvironment('BOOKING_HISTORY_RATE_LIMIT', originalHistoryRateLimit);
    restoreEnvironment('BOOKING_HISTORY_RATE_TTL_MS', originalHistoryRateTtl);
  });

  it('reserves inventory and preserves the exact booking-time price', async () => {
    const event = await createEvent({
      ticketPrice: '19.99',
      availableTickets: 4,
    });
    const attendee = await createAttendee();

    const response = await book(event.id, attendee.token, 2).expect(201);
    bookingIds.push(response.body.id as string);

    expect(response.body).toMatchObject({
      eventId: event.id,
      eventName: event.name,
      ticketCount: 2,
      unitPriceAtBooking: '19.99',
      totalPrice: '39.98',
      status: 'CONFIRMED',
    });

    await prisma!.event.update({
      where: { id: event.id },
      data: { ticketPrice: new Prisma.Decimal('25.00') },
    });
    const storedBooking = await prisma!.booking.findUniqueOrThrow({
      where: { id: response.body.id as string },
    });
    const storedEvent = await prisma!.event.findUniqueOrThrow({
      where: { id: event.id },
    });

    expect(storedBooking.unitPriceAtBooking.toFixed(2)).toBe('19.99');
    expect(storedBooking.totalPrice.toFixed(2)).toBe('39.98');
    expect(storedEvent.availableTickets).toBe(2);
  });

  it('does not oversell when two PostgreSQL booking transactions race', async () => {
    const event = await createEvent({ availableTickets: 3 });
    const attendee = await createAttendee();

    const responses = await Promise.all([
      book(event.id, attendee.token, 2),
      book(event.id, attendee.token, 2),
    ]);

    const successful = responses.filter((response) => response.status === 201);
    const rejected = responses.filter((response) => response.status === 409);
    bookingIds.push(
      ...successful.map((response) => response.body.id as string),
    );

    expect(successful).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(
      (await prisma!.event.findUniqueOrThrow({ where: { id: event.id } }))
        .availableTickets,
    ).toBe(1);
    expect(
      await prisma!.booking.count({
        where: { eventId: event.id, status: 'CONFIRMED' },
      }),
    ).toBe(1);
  });

  it('leaves inventory and booking rows unchanged for rejected reservations', async () => {
    const attendee = await createAttendee();
    const insufficient = await createEvent({ availableTickets: 1 });
    const started = await createEvent({
      availableTickets: 3,
      startsAt: new Date(Date.now() - 60_000),
    });
    const archived = await createEvent({
      availableTickets: 4,
      isArchived: true,
    });
    const overflowingTotal = await createEvent({
      availableTickets: 2,
      ticketPrice: '99999999.99',
    });

    await book(insufficient.id, attendee.token, 2).expect(409);
    await book(started.id, attendee.token, 1).expect(400);
    await book(archived.id, attendee.token, 1).expect(404);
    await book(randomUUID(), attendee.token, 1).expect(404);
    await book(overflowingTotal.id, attendee.token, 2).expect(400);

    for (const [event, expectedInventory] of [
      [insufficient, 1],
      [started, 3],
      [archived, 4],
      [overflowingTotal, 2],
    ] as const) {
      expect(
        (await prisma!.event.findUniqueOrThrow({ where: { id: event.id } }))
          .availableTickets,
      ).toBe(expectedInventory);
      expect(
        await prisma!.booking.count({ where: { eventId: event.id } }),
      ).toBe(0);
    }
  });

  it('paginates only the caller’s history with stable newest-first ordering', async () => {
    const owner = await createAttendee();
    const other = await createAttendee();
    const olderEvent = await createEvent({ name: 'Older booking event' });
    const newerEvent = await createEvent({ name: 'Newer booking event' });
    const otherEvent = await createEvent({ name: 'Other attendee event' });

    const olderBooking = await book(olderEvent.id, owner.token, 1).expect(201);
    await new Promise((resolve) => setTimeout(resolve, 5));
    const newerBooking = await book(newerEvent.id, owner.token, 2).expect(201);
    const otherBooking = await book(otherEvent.id, other.token, 3).expect(201);
    bookingIds.push(
      olderBooking.body.id as string,
      newerBooking.body.id as string,
      otherBooking.body.id as string,
    );

    const firstPage = await request(app!.getHttpServer())
      .get('/api/bookings/me?page=1&limit=1')
      .set('Authorization', `Bearer ${owner.token}`)
      .expect(200);
    const secondPage = await request(app!.getHttpServer())
      .get('/api/bookings/me?page=2&limit=1')
      .set('Authorization', `Bearer ${owner.token}`)
      .expect(200);

    expect(firstPage.body.data).toHaveLength(1);
    expect(firstPage.body.data[0]).toMatchObject({
      eventId: newerEvent.id,
      ticketCount: 2,
      unitPriceAtBooking: '20.00',
      totalPrice: '40.00',
      status: 'CONFIRMED',
    });
    expect(firstPage.body.meta).toEqual({
      total: 2,
      page: 1,
      limit: 1,
      totalPages: 2,
    });
    expect(secondPage.body.data[0].eventId).toBe(olderEvent.id);
    expect(JSON.stringify(firstPage.body)).not.toContain(otherEvent.id);
  });

  it('allows only one concurrent cancellation and restores inventory once', async () => {
    const event = await createEvent({ availableTickets: 3 });
    const attendee = await createAttendee();
    const booked = await book(event.id, attendee.token, 2).expect(201);
    const bookingId = booked.body.id as string;
    bookingIds.push(bookingId);

    const responses = await Promise.all([
      request(app!.getHttpServer())
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${attendee.token}`),
      request(app!.getHttpServer())
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${attendee.token}`),
    ]);

    expect(
      responses.map(({ status }) => status).sort((left, right) => left - right),
    ).toEqual([200, 400]);
    expect(
      (await prisma!.event.findUniqueOrThrow({ where: { id: event.id } }))
        .availableTickets,
    ).toBe(3);
    expect(
      await prisma!.booking.count({
        where: { id: bookingId, status: 'CANCELLED' },
      }),
    ).toBe(1);
  });

  it('returns a generic not-found response for another attendee booking', async () => {
    const event = await createEvent();
    const owner = await createAttendee();
    const other = await createAttendee();
    const booked = await book(event.id, owner.token, 1).expect(201);
    const bookingId = booked.body.id as string;
    bookingIds.push(bookingId);

    await request(app!.getHttpServer())
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${other.token}`)
      .expect(404, { statusCode: 404, message: 'Booking not found.', error: 'Not Found' });

    expect(
      (await prisma!.event.findUniqueOrThrow({ where: { id: event.id } }))
        .availableTickets,
    ).toBe(4);
  });

  async function createAttendee() {
    const user = await prisma!.user.create({
      data: {
        email: `booking-${randomUUID()}@example.test`,
        passwordHash: 'synthetic-integration-hash',
        role: Role.ATTENDEE,
      },
    });
    userIds.push(user.id);
    const token = await jwtService!.signAsync({
      sub: user.id,
      email: user.email,
      role: user.role,
    });
    return { token };
  }

  async function createEvent(
    overrides: Partial<{
      ticketPrice: string;
      availableTickets: number;
      startsAt: Date;
      isArchived: boolean;
      name: string;
    }> = {},
  ) {
    const event = await prisma!.event.create({
      data: {
        eventCode: randomEventCode(),
        name: 'PostgreSQL Booking Event',
        venue: 'Integration Venue',
        category: Category.CONCERT,
        startsAt: new Date(Date.now() + 60 * 60_000),
        ticketPrice: new Prisma.Decimal('20.00'),
        availableTickets: 5,
        ...overrides,
      },
    });
    eventIds.push(event.id);
    return event;
  }

  function book(eventId: string, token: string, tickets: number) {
    return request(app!.getHttpServer())
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets });
  }
});

function randomEventCode(): string {
  const suffix = randomUUID().replaceAll('-', '').slice(0, 12).toUpperCase();
  return `BK-${suffix}`;
}

function restoreEnvironment(name: string, value: string | undefined) {
  if (value === undefined) {
    delete process.env[name];
  } else {
    process.env[name] = value;
  }
}
