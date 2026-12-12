import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { configureHttpSecurity } from '../src/http/security-config.js';
import { vi } from 'vitest';

describe('AppController (e2e)', () => {
  let app: NestExpressApplication;
  let mockPrismaService: { isHealthy: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    vi.stubEnv('JWT_SECRET', 'test-only-jwt-secret-with-at-least-32-bytes');
    vi.stubEnv('WEB_ORIGIN', 'http://localhost:5173');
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
    configureHttpSecurity(app);
    await app.init();
  });

  it('/api/health (GET) - returns process liveness', () => {
    return request(app.getHttpServer()).get('/api/health').expect(200).expect({
      status: 'ok',
      service: 'event-booking-api',
    });
  });

  it('sets restrictive browser security headers on API responses', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/health')
      .expect(200);

    expect(response.headers['content-security-policy']).toContain(
      "default-src 'none'",
    );
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['x-frame-options']).toBe('DENY');
    expect(response.headers['referrer-policy']).toBe('no-referrer');
  });

  it('allows only the configured SPA origin for browser preflight requests', async () => {
    const allowed = await request(app.getHttpServer())
      .options('/api/health')
      .set('Origin', 'http://localhost:5173')
      .set('Access-Control-Request-Method', 'GET')
      .set('Access-Control-Request-Headers', 'authorization,content-type')
      .expect(204)
      .expect('Access-Control-Allow-Origin', 'http://localhost:5173');

    expect(allowed.headers['access-control-allow-credentials']).toBeUndefined();

    expect(allowed.headers['x-request-id']).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
    const denied = await request(app.getHttpServer())
      .options('/api/health')
      .set('Origin', 'https://attacker.example')
      .set('Access-Control-Request-Method', 'GET')
      .expect(404);

    expect(denied.headers['access-control-allow-origin']).toBeUndefined();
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
