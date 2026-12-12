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
const originalRegisterLimit = process.env.AUTH_REGISTER_RATE_LIMIT;
const originalLoginLimit = process.env.AUTH_LOGIN_RATE_LIMIT;
const originalEventRateLimit = process.env.EVENT_MUTATION_RATE_LIMIT;

describe('Event persistence (PostgreSQL integration)', () => {
  let app: INestApplication<App> | undefined;
  let prisma: PrismaService | undefined;
  let adminToken: string;
  const eventIds: string[] = [];
  const bookingIds: string[] = [];
  let userId: string | undefined;

  beforeAll(async () => {
    let databaseUrl: URL;
    try {
      databaseUrl = new URL(process.env.DATABASE_URL ?? '');
    } catch {
      throw new Error('Event integration tests require a test DATABASE_URL.');
    }

    if (
      !['127.0.0.1', 'localhost', '::1'].includes(databaseUrl.hostname) ||
      databaseUrl.port !== '55432' ||
      decodeURIComponent(databaseUrl.pathname.slice(1)) !==
        'event_booking_test' ||
      databaseUrl.username !== 'event_booking_test'
    ) {
      throw new Error(
        'Refusing event integration tests outside event_booking_test on loopback port 55432.',
      );
    }

    process.env.JWT_SECRET = 'p3-event-integration-secret-more-than-32-bytes';
    process.env.AUTH_REGISTER_RATE_LIMIT = '100';
    process.env.AUTH_LOGIN_RATE_LIMIT = '100';
    process.env.EVENT_MUTATION_RATE_LIMIT = '100';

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
    adminToken = await app.get(JwtService).signAsync({
      sub: randomUUID(),
      email: 'admin@example.test',
      role: Role.ADMIN,
    });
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
    if (userId) {
      await prisma!.user.deleteMany({ where: { id: userId } });
      userId = undefined;
    }
  });

  afterAll(async () => {
    await app?.close();
    restoreEnvironment('JWT_SECRET', originalJwtSecret);
    restoreEnvironment('AUTH_REGISTER_RATE_LIMIT', originalRegisterLimit);
    restoreEnvironment('AUTH_LOGIN_RATE_LIMIT', originalLoginLimit);
    restoreEnvironment('EVENT_MUTATION_RATE_LIMIT', originalEventRateLimit);
  });

  it('persists exact INR decimal prices and enforces unique codes on updates', async () => {
    const first = await createEvent('PG-PRICE-1', '0.29');
    const second = await createEvent('PG-PRICE-2', '999.99');

    const stored = await prisma!.event.findUnique({
      where: { id: first.id },
    });
    expect(stored?.ticketPrice.toFixed(2)).toBe('0.29');

    await request(app!.getHttpServer())
      .put(`/api/events/${second.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send(eventUpdateBody('PG-PRICE-1'))
      .expect(409);

    expect(
      await prisma!.event.count({ where: { eventCode: 'PG-PRICE-1' } }),
    ).toBe(1);
  });

  it('maps concurrent duplicate event-code creation to one success and one conflict', async () => {
    const eventCode = `PG-${randomUUID().slice(0, 8).toUpperCase()}`;
    const body = eventCreateBody(eventCode, '2.50');
    const responses = await Promise.all([
      request(app!.getHttpServer())
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(body),
      request(app!.getHttpServer())
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(body),
    ]);

    for (const response of responses) {
      if (response.status === 201 && typeof response.body.id === 'string') {
        eventIds.push(response.body.id);
      }
    }

    expect(
      responses
        .map((response) => response.status)
        .sort((left, right) => left - right),
    ).toEqual([201, 409]);
    expect(await prisma!.event.count({ where: { eventCode } })).toBe(1);
  });

  it('adds inventory in PostgreSQL without exceeding the integer bound', async () => {
    const created = await createEvent('PG-SEATS-1', '10.00');

    const response = await request(app!.getHttpServer())
      .post(`/api/events/${created.id}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 3 })
      .expect(200);

    expect(response.body).toEqual({
      id: created.id,
      availableTickets: 8,
      added: 3,
    });
    expect(
      (await prisma!.event.findUniqueOrThrow({ where: { id: created.id } }))
        .availableTickets,
    ).toBe(8);
  });

  it('applies public search filters together with inclusive date and price bounds', async () => {
    const startsAt = new Date(Date.now() + 60 * 60_000);
    const prefix = `DISCOVERY-${randomUUID()}`;
    const matching = await prisma!.event.create({
      data: {
        eventCode: randomEventCode('DS'),
        name: `${prefix} Tech Summit`,
        venue: 'Central Hall',
        category: Category.CONFERENCE,
        startsAt,
        ticketPrice: new Prisma.Decimal('99.50'),
        availableTickets: 25,
      },
    });
    eventIds.push(matching.id);
    const wrongVenue = await prisma!.event.create({
      data: {
        eventCode: randomEventCode('DW'),
        name: `${prefix} Tech Summit`,
        venue: 'Different Place',
        category: Category.CONFERENCE,
        startsAt,
        ticketPrice: new Prisma.Decimal('99.50'),
        availableTickets: 25,
      },
    });
    eventIds.push(wrongVenue.id);
    const archived = await prisma!.event.create({
      data: {
        eventCode: randomEventCode('DA'),
        name: `${prefix} Tech Archived`,
        venue: 'Central Hall',
        category: Category.CONFERENCE,
        startsAt: new Date(startsAt.getTime() + 60_000),
        ticketPrice: new Prisma.Decimal('99.50'),
        availableTickets: 25,
        isArchived: true,
        archivedAt: new Date(),
      },
    });
    eventIds.push(archived.id);

    const response = await request(app!.getHttpServer())
      .get('/api/events/search')
      .query({
        name: prefix.toLowerCase(),
        venue: 'hall',
        category: Category.CONFERENCE,
        startDate: startsAt.toISOString(),
        endDate: startsAt.toISOString(),
        minPrice: '99.50',
        maxPrice: '99.50',
      })
      .expect(200);

    expect(response.body.data.map((event: { id: string }) => event.id)).toEqual(
      [matching.id],
    );
    expect(response.body.meta).toEqual({
      total: 1,
      page: 1,
      limit: 20,
      totalPages: 1,
    });
  });

  it('excludes past and archived events and keeps pagination order stable', async () => {
    const prefix = `PAGE-${randomUUID()}`;
    const sameStart = new Date(Date.now() + 2 * 60 * 60_000);
    const laterStart = new Date(sameStart.getTime() + 60_000);
    const first = await createDiscoveryEvent(prefix, sameStart);
    const second = await createDiscoveryEvent(prefix, sameStart);
    const third = await createDiscoveryEvent(prefix, laterStart);
    await createDiscoveryEvent(
      prefix,
      new Date(Date.now() - 60_000),
    );
    const archived = await createDiscoveryEvent(
      prefix,
      new Date(sameStart.getTime() + 120_000),
    );
    await prisma!.event.update({
      where: { id: archived.id },
      data: { isArchived: true, archivedAt: new Date() },
    });

    const firstPage = await request(app!.getHttpServer())
      .get('/api/events/search')
      .query({ name: prefix, page: 1, limit: 1 })
      .expect(200);
    const secondPage = await request(app!.getHttpServer())
      .get('/api/events/search')
      .query({ name: prefix, page: 2, limit: 1 })
      .expect(200);
    const thirdPage = await request(app!.getHttpServer())
      .get('/api/events/search')
      .query({ name: prefix, page: 3, limit: 1 })
      .expect(200);

    const expectedOrder = [first, second]
      .sort((left, right) => left.id.localeCompare(right.id))
      .map((event) => event.id)
      .concat(third.id);
    expect([
      firstPage.body.data[0]?.id,
      secondPage.body.data[0]?.id,
      thirdPage.body.data[0]?.id,
    ]).toEqual(expectedOrder);
    expect(firstPage.body.meta.total).toBe(3);
  });

  it('returns only archived events in stable newest-first PostgreSQL pages', async () => {
    const older = await createEvent('PG-ARCH-PAGE-OLD', '25.00');
    const newer = await createEvent('PG-ARCH-PAGE-NEW', '30.00');
    const active = await createEvent('PG-ARCH-PAGE-ACTIVE', '35.00');
    const olderArchivedAt = new Date(Date.now() - 2_000);
    const newerArchivedAt = new Date(Date.now() - 1_000);

    await prisma!.event.update({
      where: { id: older.id },
      data: { isArchived: true, archivedAt: olderArchivedAt },
    });
    await prisma!.event.update({
      where: { id: newer.id },
      data: { isArchived: true, archivedAt: newerArchivedAt },
    });

    const firstPage = await request(app!.getHttpServer())
      .get('/api/events/archived')
      .set('Authorization', `Bearer ${adminToken}`)
      .query({ page: 1, limit: 1 })
      .expect(200);
    const secondPage = await request(app!.getHttpServer())
      .get('/api/events/archived')
      .set('Authorization', `Bearer ${adminToken}`)
      .query({ page: 2, limit: 1 })
      .expect(200);

    expect(firstPage.body).toMatchObject({
      data: [{ id: newer.id, archivedAt: newerArchivedAt.toISOString() }],
      meta: { total: 2, page: 1, limit: 1, totalPages: 2 },
    });
    expect(secondPage.body).toMatchObject({
      data: [{ id: older.id, archivedAt: olderArchivedAt.toISOString() }],
      meta: { total: 2, page: 2, limit: 1, totalPages: 2 },
    });
    expect(firstPage.body.data[0]).not.toHaveProperty('isArchived');
    expect(firstPage.body.data[0]).not.toHaveProperty('userId');
    expect(firstPage.body.data.some((event: { id: string }) => event.id === active.id)).toBe(false);
  });

  it('archives an event without deleting a booking that references it', async () => {
    const created = await createEvent('PG-ARCHIVE-1', '25.00');
    const user = await prisma!.user.create({
      data: {
        email: `event-owner-${randomUUID()}@example.test`,
        passwordHash: 'synthetic-integration-hash',
        role: Role.ATTENDEE,
      },
    });
    userId = user.id;
    const event = await prisma!.event.findUniqueOrThrow({
      where: { id: created.id },
    });
    const booking = await prisma!.booking.create({
      data: {
        userId: user.id,
        eventId: event.id,
        ticketCount: 1,
        unitPriceAtBooking: event.ticketPrice,
        totalPrice: new Prisma.Decimal('25.00'),
      },
    });
    bookingIds.push(booking.id);

    await request(app!.getHttpServer())
      .delete(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    const archivedEvent = await prisma!.event.findUnique({
      where: { id: event.id },
    });
    await request(app!.getHttpServer())
      .delete(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const repeatedlyArchivedEvent = await prisma!.event.findUnique({
      where: { id: event.id },
    });
    const preservedBooking = await prisma!.booking.findUnique({
      where: { id: booking.id },
    });
    expect(archivedEvent?.isArchived).toBe(true);
    expect(archivedEvent?.archivedAt).toBeInstanceOf(Date);
    expect(repeatedlyArchivedEvent?.archivedAt).toEqual(archivedEvent?.archivedAt);
    expect(preservedBooking?.eventId).toBe(event.id);
  });

  async function createEvent(eventCode: string, ticketPrice: string) {
    const response = await request(app!.getHttpServer())
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(eventCreateBody(eventCode, ticketPrice))
      .expect(201);

    eventIds.push(response.body.id as string);
    expect(response.body.ticketPrice).toBe(
      new Prisma.Decimal(ticketPrice).toFixed(2),
    );
    return response.body as { id: string };
  }

  async function createDiscoveryEvent(namePrefix: string, startsAt: Date) {
    const event = await prisma!.event.create({
      data: {
        eventCode: randomEventCode('DP'),
        name: `${namePrefix} Event`,
        venue: 'Discovery Test Venue',
        category: Category.CONCERT,
        startsAt,
        ticketPrice: new Prisma.Decimal('20.00'),
        availableTickets: 5,
      },
    });
    eventIds.push(event.id);
    return event;
  }
});

function eventCreateBody(eventCode: string, ticketPrice: string) {
  return {
    eventCode,
    name: 'PostgreSQL Event',
    venue: 'Integration Venue',
    category: Category.CONCERT,
    startsAt: new Date(Date.now() + 60 * 60_000).toISOString(),
    ticketPrice,
    availableTickets: 5,
  };
}

function randomEventCode(prefix: string): string {
  const suffix = randomUUID().replaceAll('-', '').slice(0, 12).toUpperCase();
  return `${prefix}-${suffix}`;
}

function eventUpdateBody(eventCode: string) {
  return {
    eventCode,
    name: 'Updated PostgreSQL Event',
    venue: 'Integration Venue',
    category: Category.CONCERT,
    startsAt: new Date(Date.now() + 2 * 60 * 60_000).toISOString(),
    ticketPrice: '30.00',
  };
}

function restoreEnvironment(name: string, value: string | undefined) {
  if (value === undefined) {
    delete process.env[name];
  } else {
    process.env[name] = value;
  }
}
