import { randomUUID } from 'node:crypto';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import { ValidationPipe } from '@nestjs/common';
import { Category, Role } from '@prisma/client';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const originalJwtSecret = process.env.JWT_SECRET;
const originalEventRateLimit = process.env.EVENT_MUTATION_RATE_LIMIT;
const originalEventRateTtl = process.env.EVENT_MUTATION_RATE_TTL_MS;

describe('Event mutation rate limit (e2e)', () => {
  let app: INestApplication<App>;
  let adminToken: string;

  beforeAll(async () => {
    process.env.JWT_SECRET = 'p3-rate-limit-test-secret-more-than-32-bytes';
    process.env.EVENT_MUTATION_RATE_LIMIT = '1';
    process.env.EVENT_MUTATION_RATE_TTL_MS = '60000';

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue({
        event: {
          create: vi.fn(async ({ data }) => ({
            id: randomUUID(),
            ...data,
            createdAt: new Date(),
            updatedAt: new Date(),
            isArchived: false,
            archivedAt: null,
          })),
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
    adminToken = await app.get(JwtService).signAsync({
      sub: randomUUID(),
      email: 'admin@example.test',
      role: Role.ADMIN,
    });
  });

  afterAll(async () => {
    await app?.close();
    restoreEnvironment('JWT_SECRET', originalJwtSecret);
    restoreEnvironment('EVENT_MUTATION_RATE_LIMIT', originalEventRateLimit);
    restoreEnvironment('EVENT_MUTATION_RATE_TTL_MS', originalEventRateTtl);
  });

  it('returns 429 with Retry-After after the configured admin mutation limit', async () => {
    const body = {
      eventCode: 'RATE-1',
      name: 'Rate Limited Event',
      venue: 'Test Venue',
      category: Category.CONCERT,
      startsAt: new Date(Date.now() + 60 * 60_000).toISOString(),
      ticketPrice: '15.00',
      availableTickets: 1,
    };

    await request(app.getHttpServer())
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(body)
      .expect(201);

    const limited = await request(app.getHttpServer())
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .set('X-Forwarded-For', '203.0.113.99')
      .send({ ...body, eventCode: 'RATE-2' })
      .expect(429);

    expect(Number(limited.headers['retry-after'])).toBeGreaterThan(0);
    expect(limited.body.message).toBe(
      'Too many requests. Please try again later.',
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
