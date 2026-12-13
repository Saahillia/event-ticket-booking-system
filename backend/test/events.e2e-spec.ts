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

interface EventRecord {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: Category;
  startsAt: Date;
  ticketPrice: Prisma.Decimal;
  availableTickets: number;
  isArchived: boolean;
  archivedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

interface EventCreateData {
  eventCode: string;
  name: string;
  venue: string;
  category: Category;
  startsAt: Date;
  ticketPrice: Prisma.Decimal;
  availableTickets: number;
}

interface EventUpdateWhere {
  id: string;
  isArchived?: false;
  startsAt?: { gt: Date };
  availableTickets?: { lte: number };
}

interface EventUpdateData {
  eventCode?: string;
  name?: string;
  venue?: string;
  category?: Category;
  startsAt?: Date;
  ticketPrice?: Prisma.Decimal;
  availableTickets?: number | { increment: number };
  isArchived?: boolean;
  archivedAt?: Date;
}

const originalJwtSecret = process.env.JWT_SECRET;
const originalEventRateLimit = process.env.EVENT_MUTATION_RATE_LIMIT;
const originalEventRateTtl = process.env.EVENT_MUTATION_RATE_TTL_MS;

describe('EventsController (e2e)', () => {
  let app: INestApplication<App>;
  let adminToken: string;
  let attendeeToken: string;
  const events = new Map<string, EventRecord>();

  const fakePrismaService = {
    event: {
      findUnique: vi.fn(
        async ({ where }: { where: { id?: string; eventCode?: string } }) => {
          if (where.id) {
            return events.get(where.id) ?? null;
          }
          if (where.eventCode) {
            return (
              [...events.values()].find(
                (event) => event.eventCode === where.eventCode,
              ) ?? null
            );
          }
          return null;
        },
      ),
      create: vi.fn(async ({ data }: { data: EventCreateData }) => {
        if (
          [...events.values()].some(
            (event) => event.eventCode === data.eventCode,
          )
        ) {
          throw Object.assign(new Error('Unique event code'), {
            code: 'P2002',
          });
        }

        const now = new Date();
        const event: EventRecord = {
          id: randomUUID(),
          ...data,
          isArchived: false,
          archivedAt: null,
          createdAt: now,
          updatedAt: now,
        };
        events.set(event.id, event);
        return event;
      }),
      updateMany: vi.fn(
        async ({
          where,
          data,
        }: {
          where: EventUpdateWhere;
          data: EventUpdateData;
        }) => {
          const event = events.get(where.id);
          if (!event || (where.isArchived === false && event.isArchived)) {
            return { count: 0 };
          }
          if (where.startsAt && event.startsAt <= where.startsAt.gt) {
            return { count: 0 };
          }
          if (
            where.availableTickets &&
            event.availableTickets > where.availableTickets.lte
          ) {
            return { count: 0 };
          }
          if (
            data.eventCode &&
            [...events.values()].some(
              (candidate) =>
                candidate.id !== event.id &&
                candidate.eventCode === data.eventCode,
            )
          ) {
            throw Object.assign(new Error('Unique event code'), {
              code: 'P2002',
            });
          }

          const { availableTickets, ...fields } = data;
          Object.assign(event, fields, { updatedAt: new Date() });
          if (typeof availableTickets === 'number') {
            event.availableTickets = availableTickets;
          } else if (availableTickets) {
            event.availableTickets += availableTickets.increment;
          }
          return { count: 1 };
        },
      ),
      findMany: vi.fn(async ({
        where,
        skip,
        take,
      }: {
        where: { isArchived?: boolean };
        skip: number;
        take: number;
      }) =>
        [...events.values()]
          .filter((event) => where.isArchived === undefined || event.isArchived === where.isArchived)
          .sort((left, right) => (right.archivedAt?.getTime() ?? 0) - (left.archivedAt?.getTime() ?? 0) || left.id.localeCompare(right.id))
          .slice(skip, skip + take),
      ),
      count: vi.fn(async ({ where }: { where: { isArchived?: boolean } }) =>
        [...events.values()].filter((event) => where.isArchived === undefined || event.isArchived === where.isArchived).length,
      ),
    },
  };

  beforeAll(async () => {
    process.env.JWT_SECRET = 'p3-events-test-secret-more-than-32-bytes';
    process.env.EVENT_MUTATION_RATE_LIMIT = '100';
    process.env.EVENT_MUTATION_RATE_TTL_MS = '900000';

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
    const jwt = app.get(JwtService);
    adminToken = await jwt.signAsync({
      sub: randomUUID(),
      email: 'admin@example.test',
      role: Role.ADMIN,
    });
    attendeeToken = await jwt.signAsync({
      sub: randomUUID(),
      email: 'attendee@example.test',
      role: Role.ATTENDEE,
    });
  });

  beforeEach(() => {
    events.clear();
  });

  afterAll(async () => {
    await app?.close();
    restoreEnvironment('JWT_SECRET', originalJwtSecret);
    restoreEnvironment('EVENT_MUTATION_RATE_LIMIT', originalEventRateLimit);
    restoreEnvironment('EVENT_MUTATION_RATE_TTL_MS', originalEventRateTtl);
  });

  it('requires authentication for every event mutation route', async () => {
    const server = request(app.getHttpServer());

    await server.post('/api/events').send({}).expect(401);
    await server
      .put('/api/events/0df006d6-fcf9-4ee2-bb8a-df596791ffb3')
      .send({})
      .expect(401);
    await server
      .delete('/api/events/0df006d6-fcf9-4ee2-bb8a-df596791ffb3')
      .expect(401);
    await server
      .post('/api/events/0df006d6-fcf9-4ee2-bb8a-df596791ffb3/add-seats')
      .send({})
      .expect(401);
  });

  it('creates an event with normalized code and an exact decimal-string price', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(createEventPayload({ eventCode: ' tech-1 ', ticketPrice: '99.5' }))
      .expect(201);

    expect(response.body).toMatchObject({
      eventCode: 'TECH-1',
      name: 'Integration Event',
      ticketPrice: '99.50',
      availableTickets: 10,
    });
    expect(response.body).not.toHaveProperty('isArchived');
    expect(response.body).not.toHaveProperty('archivedAt');
  });

  it('rejects attendee mutation requests and does not create an event', async () => {
    await request(app.getHttpServer())
      .post('/api/events')
      .set('Authorization', `Bearer ${attendeeToken}`)
      .send(createEventPayload())
      .expect(403);

    expect(events.size).toBe(0);
  });

  it.each([
    [{ ...createEventPayload(), isArchived: true }],
    [{ ...createEventPayload(), ticketPrice: 99.5 }],
    [{ ...createEventPayload(), availableTickets: -1 }],
    [{ ...createEventPayload(), availableTickets: '10' }],
    [{ ...createEventPayload(), availableTickets: true }],
    [{ ...createEventPayload(), startsAt: '2030-01-01T10:00:00' }],
    [{ ...createEventPayload(), startsAt: '2000-01-01T10:00:00Z' }],
    [{ ...createEventPayload(), category: 'UNLISTED' }],
  ])('rejects invalid or mass-assigned create input', async (payload) => {
    await request(app.getHttpServer())
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(payload)
      .expect(400);

    expect(events.size).toBe(0);
  });

  it('maps duplicate event codes on create and update to conflict responses', async () => {
    const first = await createEventRequest('DUP-1');
    await createEventRequest('DUP-2');

    await request(app.getHttpServer())
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(createEventPayload({ eventCode: 'dup-1' }))
      .expect(409);

    await request(app.getHttpServer())
      .put(`/api/events/${first.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send(updateEventPayload({ eventCode: 'DUP-2' }))
      .expect(409);
  });

  it('allows correcting a past active event but prevents adding seats after start', async () => {
    const created = await createEventRequest('PAST-1');
    const event = events.get(created.id);
    if (!event) throw new Error('Expected the created event to be stored.');
    event.startsAt = new Date(Date.now() - 60_000);

    await request(app.getHttpServer())
      .put(`/api/events/${created.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send(
        updateEventPayload({
          name: 'Corrected after the event',
          startsAt: event.startsAt.toISOString(),
        }),
      )
      .expect(200);

    await request(app.getHttpServer())
      .post(`/api/events/${created.id}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 2 })
      .expect(400);
  });

  it('archives idempotently and rejects edits or inventory additions afterward', async () => {
    const created = await createEventRequest('ARCH-1');
    const archiveUrl = `/api/events/${created.id}`;

    const firstResponse = await request(app.getHttpServer())
      .delete(archiveUrl)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const archivedAt = events.get(created.id)?.archivedAt;
    const repeatedResponse = await request(app.getHttpServer())
      .delete(archiveUrl)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(repeatedResponse.body).toEqual(firstResponse.body);
    expect(events.get(created.id)?.archivedAt).toEqual(archivedAt);

    await request(app.getHttpServer())
      .put(archiveUrl)
      .set('Authorization', `Bearer ${adminToken}`)
      .send(updateEventPayload())
      .expect(400);
    await request(app.getHttpServer())
      .post(`${archiveUrl}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 1 })
      .expect(400);
  });

  it('lists archived events, including past events, only for admins', async () => {
    const server = request(app.getHttpServer())
    await server.get('/api/events/archived').expect(401)
    await server
      .get('/api/events/archived')
      .set('Authorization', `Bearer ${attendeeToken}`)
      .expect(403)

    const created = await createEventRequest('ARCH-LIST-1')
    const event = events.get(created.id)
    if (!event) throw new Error('Expected the created event to be stored.')
    event.startsAt = new Date(Date.now() - 60_000)
    await server
      .delete(`/api/events/${created.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200)

    const response = await server
      .get('/api/events/archived?page=1&limit=10')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200)

    expect(response.body).toMatchObject({
      data: [{ id: created.id, eventCode: 'ARCH-LIST-1', archivedAt: expect.any(String) }],
      meta: { total: 1, page: 1, limit: 10, totalPages: 1 },
    })
    expect(response.body.data[0]).not.toHaveProperty('isArchived')
    expect(response.body.data[0]).not.toHaveProperty('userId')
  })

  it('adds a bounded positive inventory amount to a future active event', async () => {
    const created = await createEventRequest('SEATS-1');

    const response = await request(app.getHttpServer())
      .post(`/api/events/${created.id}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 5 })
      .expect(200);

    expect(response.body).toEqual({
      id: created.id,
      availableTickets: 15,
      added: 5,
    });
  });

  it('rejects invalid UUIDs and non-positive seat additions', async () => {
    await request(app.getHttpServer())
      .delete('/api/events/not-a-uuid')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(400);

    const created = await createEventRequest('SEATS-2');
    await request(app.getHttpServer())
      .post(`/api/events/${created.id}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 0 })
      .expect(400);

    await request(app.getHttpServer())
      .post(`/api/events/${created.id}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: '5' })
      .expect(400);
  });

  it('rejects inventory overflow and returns not found for missing events', async () => {
    const created = await createEventRequest('SEATS-3');

    await request(app.getHttpServer())
      .post(`/api/events/${created.id}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 2_147_483_647 })
      .expect(400);

    const missingId = randomUUID();
    await request(app.getHttpServer())
      .put(`/api/events/${missingId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send(updateEventPayload())
      .expect(404);
    await request(app.getHttpServer())
      .delete(`/api/events/${missingId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(404);
    await request(app.getHttpServer())
      .post(`/api/events/${missingId}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 1 })
      .expect(404);
  });

  async function createEventRequest(eventCode: string) {
    const response = await request(app.getHttpServer())
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(createEventPayload({ eventCode }))
      .expect(201);
    return response.body as { id: string };
  }
});

function createEventPayload(
  overrides: Partial<{
    eventCode: string;
    name: string;
    venue: string;
    category: Category;
    startsAt: string;
    ticketPrice: string | number;
    availableTickets: number;
  }> = {},
) {
  return {
    eventCode: 'TECH-1',
    name: 'Integration Event',
    venue: 'Test Venue',
    category: Category.CONCERT,
    startsAt: new Date(Date.now() + 60 * 60_000).toISOString(),
    ticketPrice: '12.50',
    availableTickets: 10,
    ...overrides,
  };
}

function updateEventPayload(
  overrides: Partial<{
    eventCode: string;
    name: string;
    venue: string;
    category: Category;
    startsAt: string;
    ticketPrice: string;
  }> = {},
) {
  const { availableTickets: _availableTickets, ...fields } =
    createEventPayload(overrides);
  return fields;
}

function restoreEnvironment(name: string, value: string | undefined) {
  if (value === undefined) {
    delete process.env[name];
  } else {
    process.env[name] = value;
  }
}
