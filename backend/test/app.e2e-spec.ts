import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { vi } from 'vitest';

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;
  let mockPrismaService: { isHealthy: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    vi.stubEnv('JWT_SECRET', 'test-only-jwt-secret-with-at-least-32-bytes');
    mockPrismaService = {
      isHealthy: vi.fn().mockResolvedValue(true),
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrismaService)
      .compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
  });

  it('/api/health (GET) - returns process liveness', () => {
    return request(app.getHttpServer())
      .get('/api/health')
      .expect(200)
      .expect({
        status: 'ok',
        service: 'event-booking-api',
      });
  });

  it('/api/health/ready (GET) - returns 200 when database is ready', () => {
    return request(app.getHttpServer())
      .get('/api/health/ready')
      .expect(200)
      .expect({
        status: 'ok',
        database: 'connected',
      });
  });

  it('/api/health/ready (GET) - returns 503 when database is degraded', () => {
    mockPrismaService.isHealthy.mockResolvedValueOnce(false);
    return request(app.getHttpServer())
      .get('/api/health/ready')
      .expect(503)
      .expect({
        status: 'degraded',
        database: 'disconnected',
      });
  });

  afterEach(async () => {
    if (app) {
      await app.close();
    }
    vi.unstubAllEnvs();
  });
});
