import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import { ValidationPipe } from '@nestjs/common';
import { Category, Prisma } from '@prisma/client';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const originalJwtSecret = process.env.JWT_SECRET;
const originalPublicRateLimit = process.env.EVENT_PUBLIC_RATE_LIMIT;
const originalPublicRateTtl = process.env.EVENT_PUBLIC_RATE_TTL_MS;

const eventRecord = {
  id: '0df006d6-fcf9-4ee2-bb8a-df596791ffb3',
  eventCode: 'TECH-2026',
  name: 'Global Tech Summit',
  venue: 'Convention Hall',
  category: Category.CONFERENCE,
  startsAt: new Date('2026-12-15T18:00:00.000Z'),
  ticketPrice: new Prisma.Decimal('99.50'),
  availableTickets: 25,
};

describe('Public event discovery (e2e)', () => {
  let app: INestApplication<App>;
  const findMany = vi.fn().mockResolvedValue([]);
  const count = vi.fn().mockResolvedValue(0);

  beforeAll(async () => {
    process.env.JWT_SECRET = 'p3-discovery-test-secret-more-than-32-bytes';
    process.env.EVENT_PUBLIC_RATE_LIMIT = '100';
    process.env.EVENT_PUBLIC_RATE_TTL_MS = '900000';

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue({
        event: {
          findMany,
          count,
        },
      })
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
  });

  beforeEach(() => {
    findMany.mockReset().mockResolvedValue([]);
    count.mockReset().mockResolvedValue(0);
  });

  afterAll(async () => {
    await app?.close();
    restoreEnvironment('JWT_SECRET', originalJwtSecret);
    restoreEnvironment('EVENT_PUBLIC_RATE_LIMIT', originalPublicRateLimit);
    restoreEnvironment('EVENT_PUBLIC_RATE_TTL_MS', originalPublicRateTtl);
  });

  it('allows anonymous visitors to retrieve a paginated upcoming-event page', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/events')
      .expect(200);

    expect(response.body).toEqual({
      data: [],
      meta: {
        total: 0,
        page: 1,
        limit: 20,
        totalPages: 0,
      },
    });
  });

  it('combines search filters and returns a stable paginated public response', async () => {
    const startDate = '2026-12-10T00:00:00.000Z';
    const endDate = '2026-12-20T23:59:59.999Z';
    findMany.mockResolvedValue([eventRecord]);
    count.mockResolvedValue(1);

    const response = await request(app.getHttpServer())
      .get('/api/events/search')
      .query({
        name: 'Tech',
        venue: 'Hall',
        category: 'CONFERENCE',
        startDate,
        endDate,
        minPrice: '10.00',
        maxPrice: '150.00',
        page: '2',
        limit: '10',
      })
      .expect(200);

    expect(response.body).toEqual({
      data: [
        {
          ...eventRecord,
          startsAt: eventRecord.startsAt.toISOString(),
          ticketPrice: '99.50',
        },
      ],
      meta: { total: 1, page: 2, limit: 10, totalPages: 1 },
    });
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          isArchived: false,
          startsAt: expect.objectContaining({
            gt: expect.any(Date),
            gte: new Date(startDate),
            lte: new Date(endDate),
          }),
          name: { contains: 'Tech', mode: 'insensitive' },
          venue: { contains: 'Hall', mode: 'insensitive' },
          category: Category.CONFERENCE,
          ticketPrice: {
            gte: new Prisma.Decimal('10.00'),
            lte: new Prisma.Decimal('150.00'),
          },
        }),
        orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
        skip: 10,
        take: 10,
      }),
    );
  });

  it.each([
    ['reversed date bounds', { startDate: '2026-12-20T00:00:00Z', endDate: '2026-12-10T00:00:00Z' }],
    ['reversed price bounds', { minPrice: '100.00', maxPrice: '10.00' }],
    ['oversized page limit', { limit: '51' }],
    ['oversized page number', { page: '10001' }],
    ['unknown filter', { sql: 'ignored' }],
  ])('rejects %s with a client error', async (_description, query) => {
    await request(app.getHttpServer())
      .get('/api/events/search')
      .query(query)
      .expect(400);

    expect(findMany).not.toHaveBeenCalled();
  });
});

function restoreEnvironment(name: string, value: string | undefined) {
  if (value === undefined) {
    delete process.env[name];
  } else {
    process.env[name] = value;
  }
}
