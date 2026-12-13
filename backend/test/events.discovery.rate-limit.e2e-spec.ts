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

describe('Public event discovery rate limit (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    process.env.JWT_SECRET = 'p3-public-rate-test-secret-more-than-32-bytes';
    process.env.EVENT_PUBLIC_RATE_LIMIT = '1';
    process.env.EVENT_PUBLIC_RATE_TTL_MS = '60000';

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
  });

  it('limits each public route and returns a positive Retry-After value', async () => {
    await request(app.getHttpServer()).get('/api/events').expect(200);
    const limited = await request(app.getHttpServer())
      .get('/api/events')
      .set('X-Forwarded-For', '203.0.113.99')
      .expect(429);

    expect(Number(limited.headers['retry-after'])).toBeGreaterThan(0);

    await request(app.getHttpServer()).get('/api/events/search').expect(200);
  });
});

function restoreEnvironment(name: string, value: string | undefined) {
  if (value === undefined) {
    delete process.env[name];
  } else {
    process.env[name] = value;
  }
}
