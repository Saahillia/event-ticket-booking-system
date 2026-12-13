import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import { ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const originalJwtSecret = process.env.JWT_SECRET;
const originalPublicRateLimit = process.env.EVENT_PUBLIC_RATE_LIMIT;
const originalPublicRateTtl = process.env.EVENT_PUBLIC_RATE_TTL_MS;
const originalVercel = process.env.VERCEL;

describe('Public event discovery rate limit (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    process.env.JWT_SECRET = 'p3-public-rate-test-secret-more-than-32-bytes';
    process.env.EVENT_PUBLIC_RATE_LIMIT = '1';
    process.env.EVENT_PUBLIC_RATE_TTL_MS = '60000';
    process.env.VERCEL = '1';

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue({
        event: {
          findMany: vi.fn().mockResolvedValue([]),
          count: vi.fn().mockResolvedValue(0),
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

  afterAll(async () => {
    await app?.close();
    restoreEnvironment('JWT_SECRET', originalJwtSecret);
    restoreEnvironment('EVENT_PUBLIC_RATE_LIMIT', originalPublicRateLimit);
    restoreEnvironment('EVENT_PUBLIC_RATE_TTL_MS', originalPublicRateTtl);
    restoreEnvironment('VERCEL', originalVercel);
  });

  it('limits each public route and returns a positive Retry-After value', async () => {
    const server = app.getHttpServer();
    await request(server)
      .get('/api/events')
      .set('x-vercel-forwarded-for', '203.0.113.99')
      .expect(200);
    await request(server)
      .get('/api/events')
      .set('x-vercel-forwarded-for', '203.0.113.100')
      .expect(200);
    const limited = await request(server)
      .get('/api/events')
      .set('x-vercel-forwarded-for', '203.0.113.99')
      .expect(429);

    expect(Number(limited.headers['retry-after'])).toBeGreaterThan(0);

    await request(server)
      .get('/api/events/search')
      .set('x-vercel-forwarded-for', '203.0.113.99')
      .expect(200);
  });
});

function restoreEnvironment(name: string, value: string | undefined) {
  if (value === undefined) {
    delete process.env[name];
  } else {
    process.env[name] = value;
  }
}
