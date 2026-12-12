import { BadRequestException, Controller, Get, Logger } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { configureHttpSecurity } from '../src/http/security-config.js';
import { requestContextMiddleware } from '../src/http/request-context.middleware.js';
import { SafeExceptionFilter } from '../src/http/safe-exception.filter.js';
import { configureHttpServerTimeouts } from '../src/http/http-server-timeouts.js';
import { vi } from 'vitest';

@Controller('security-test')
class SecurityFailureTestController {
  @Get('unexpected')
  throwUnexpectedError(): never {
    throw new Error('SENSITIVE_EXCEPTION_MARKER');
  }

  @Get('database-unavailable')
  throwDatabaseConnectionError(): never {
    const error = Object.assign(
      new Error('DATABASE_URL=postgres://user:password@db.example'),
      { code: 'EAI_AGAIN' },
    );
    throw error;
  }

  @Get('untrusted-code')
  throwErrorWithUntrustedCode(): never {
    throw Object.assign(new Error('untrusted message'), {
      code: 'TOKEN_SECRET_MARKER',
    });
  }

  @Get('untrusted-prisma-code')
  throwErrorWithUntrustedPrismaCode(): never {
    throw Object.assign(new Error('untrusted database message'), {
      code: 'P9999',
    });
  }

  @Get('known-client-error')
  throwKnownClientError(): never {
    throw new BadRequestException('Safe client message');
  }
}

describe('AppController (e2e)', () => {
  let app: NestExpressApplication;
  let mockPrismaService: {
    isHealthy: ReturnType<typeof vi.fn>;
    isSchemaReady: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    vi.stubEnv('JWT_SECRET', 'test-only-jwt-secret-with-at-least-32-bytes');
    vi.stubEnv('WEB_ORIGIN', 'http://localhost:5173');
    mockPrismaService = {
      isHealthy: vi.fn().mockResolvedValue(true),
      isSchemaReady: vi.fn().mockResolvedValue(true),
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [SecurityFailureTestController],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrismaService)
      .compile();

    app = moduleFixture.createNestApplication();
    configureHttpServerTimeouts(app.getHttpServer());
    app.setGlobalPrefix('api');
    app.use(requestContextMiddleware);
    configureHttpSecurity(app);
    app.useGlobalFilters(new SafeExceptionFilter());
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

  it('bounds time allowed to receive HTTP headers and request bodies', () => {
    const server = app.getHttpServer();

    expect(server.headersTimeout).toBe(10_000);
    expect(server.requestTimeout).toBe(30_000);
  });

  it('attaches a generated request ID and ignores an untrusted supplied ID', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/health')
      .set('X-Request-Id', 'attacker-controlled-id')
      .expect(200);

    expect(response.headers['x-request-id']).toBeDefined();
    expect(response.headers['x-request-id']).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
    expect(response.headers['x-request-id']).not.toBe('attacker-controlled-id');
  });

  it('returns a generic 500 and logs only redacted request metadata', async () => {
    const errorLog = vi
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);

    const response = await request(app.getHttpServer())
      .get('/api/security-test/unexpected?token=QUERY_SECRET_MARKER')
      .set('Authorization', 'Bearer AUTHORIZATION_SECRET_MARKER')
      .send({ password: 'BODY_SECRET_MARKER' })
      .expect(500);

    expect(response.body).toEqual({
      statusCode: 500,
      message: 'Internal server error',
    });
    expect(response.text).not.toContain('SENSITIVE_EXCEPTION_MARKER');

    const logs = errorLog.mock.calls.flat().map(String).join('\n');
    expect(logs).not.toContain('SENSITIVE_EXCEPTION_MARKER');
    expect(logs).not.toContain('QUERY_SECRET_MARKER');
    expect(logs).not.toContain('AUTHORIZATION_SECRET_MARKER');
    expect(logs).not.toContain('BODY_SECRET_MARKER');
    expect(response.headers['x-request-id']).toBeDefined();
    expect(logs).toContain(response.headers['x-request-id']);
    expect(logs).toContain('"method":"GET"');
    expect(logs).toContain('"path":"/api/security-test/unexpected"');
    expect(logs).toContain('"statusCode":500');
  });

  it('logs an allowlisted database error code without logging its message', async () => {
    const errorLog = vi
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);

    const response = await request(app.getHttpServer())
      .get('/api/security-test/database-unavailable')
      .expect(500);

    const logEntry = JSON.parse(String(errorLog.mock.calls[0]?.[0]));
    expect(logEntry).toMatchObject({
      requestId: response.headers['x-request-id'],
      method: 'GET',
      path: '/api/security-test/database-unavailable',
      statusCode: 500,
      errorCategory: 'database_connection',
      errorCode: 'EAI_AGAIN',
    });
    expect(JSON.stringify(logEntry)).not.toContain('DATABASE_URL');
    expect(JSON.stringify(logEntry)).not.toContain('password');
    expect(JSON.stringify(logEntry)).not.toContain('db.example');
    expect(response.body).toEqual({
      statusCode: 500,
      message: 'Internal server error',
    });
  });

  it('does not log an arbitrary exception code', async () => {
    const errorLog = vi
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    await request(app.getHttpServer())
      .get('/api/security-test/untrusted-code')
      .expect(500);

    const log = String(errorLog.mock.calls[0]?.[0]);
    expect(log).toContain('"errorCategory":"unknown"');
    expect(log).toContain('"errorCode":"unknown"');
    expect(log).not.toContain('TOKEN_SECRET_MARKER');
    expect(log).not.toContain('untrusted message');
  });

  it('does not treat an unreviewed Prisma-shaped code as allowlisted', async () => {
    const errorLog = vi
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    await request(app.getHttpServer())
      .get('/api/security-test/untrusted-prisma-code')
      .expect(500);

    const log = String(errorLog.mock.calls[0]?.[0]);
    expect(log).toContain('"errorCategory":"unknown"');
    expect(log).toContain('"errorCode":"unknown"');
    expect(log).not.toContain('P9999');
    expect(log).not.toContain('untrusted database message');
  });

  it('preserves known client errors and attaches their request ID', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/security-test/known-client-error')
      .expect(400);

    expect(response.body).toMatchObject({
      statusCode: 400,
      message: 'Safe client message',
    });
    expect(response.headers['x-request-id']).toBeDefined();
    expect(response.headers['x-request-id']).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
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

  it('exposes the server request ID to the configured browser origin', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/health')
      .set('Origin', 'http://localhost:5173')
      .expect(200);

    expect(
      response.headers['access-control-expose-headers']?.toLowerCase(),
    ).toContain('x-request-id');
  });

  it('/api/health/ready (GET) - returns 200 when database is ready', () => {
    return request(app.getHttpServer())
      .get('/api/health/ready')
      .expect(200)
      .expect({
        status: 'ok',
        database: 'connected',
        schema: 'ready',
      });
  });

  it('/api/health/ready (GET) - returns 503 when application tables are missing', () => {
    mockPrismaService.isSchemaReady.mockResolvedValueOnce(false);
    return request(app.getHttpServer())
      .get('/api/health/ready')
      .expect(503)
      .expect({
        status: 'degraded',
        database: 'connected',
        schema: 'missing',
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
        schema: 'unknown',
      });
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    if (app) {
      await app.close();
    }
    vi.unstubAllEnvs();
  });
});
