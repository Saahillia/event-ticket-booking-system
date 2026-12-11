import { ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { AuthService } from '../src/auth/auth.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { configureJsonBodyParser } from '../src/http/json-body-parser.js';

const rateLimitEnvNames = [
  'JWT_SECRET',
  'AUTH_REGISTER_RATE_LIMIT',
  'AUTH_REGISTER_RATE_TTL_MS',
  'AUTH_LOGIN_RATE_LIMIT',
  'AUTH_LOGIN_RATE_TTL_MS',
] as const;

const originalRateLimitEnv = new Map(
  rateLimitEnvNames.map((name) => [name, process.env[name]]),
);

describe('Auth rate limits (e2e)', () => {
  let app: NestExpressApplication;

  const authService = {
    register: vi.fn().mockResolvedValue({
      user: {
        id: 'user-id',
        email: 'attendee@example.com',
        role: 'ATTENDEE',
      },
      accessToken: 'test-token',
    }),
    login: vi.fn().mockResolvedValue({
      user: {
        id: 'user-id',
        email: 'attendee@example.com',
        role: 'ATTENDEE',
      },
      accessToken: 'test-token',
    }),
  };

  beforeAll(async () => {
    process.env.JWT_SECRET = 'test-only-jwt-secret-with-at-least-32-bytes';
    process.env.AUTH_REGISTER_RATE_LIMIT = '2';
    process.env.AUTH_REGISTER_RATE_TTL_MS = '500';
    process.env.AUTH_LOGIN_RATE_LIMIT = '2';
    process.env.AUTH_LOGIN_RATE_TTL_MS = '500';

    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue({ isHealthy: vi.fn().mockResolvedValue(true) })
      .overrideProvider(AuthService)
      .useValue(authService)
      .compile();

    app = moduleFixture.createNestApplication<NestExpressApplication>({
      bodyParser: false,
    });
    app.set('trust proxy', false);
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    configureJsonBodyParser(app);
    await app.init();
  });

  it('limits each route by IP, resets the window, and rejects oversized JSON', async () => {
    expect(app.getHttpAdapter().getInstance().get('trust proxy')).toBe(false);
    const server = app.getHttpServer();
    const registrationPayload = {
      email: 'attendee@example.com',
      password: 'Password123!',
    };

    await request(server)
      .post('/api/auth/register')
      .set('X-Forwarded-For', '203.0.113.1')
      .send(registrationPayload)
      .expect(201);
    await request(server)
      .post('/api/auth/register')
      .set('X-Forwarded-For', '203.0.113.2')
      .send(registrationPayload)
      .expect(201);

    const blockedRegistration = await request(server)
      .post('/api/auth/register')
      .set('X-Forwarded-For', '203.0.113.3')
      .send(registrationPayload)
      .expect(429);

    expect(Number(blockedRegistration.headers['retry-after'])).toBeGreaterThan(
      0,
    );
    expect(blockedRegistration.body.message).toBe(
      'Too many requests. Please try again later.',
    );
    expect(JSON.stringify(blockedRegistration.body)).not.toContain(
      registrationPayload.email,
    );
    expect(authService.register).toHaveBeenCalledTimes(2);

    await request(server)
      .post('/api/auth/login')
      .send(registrationPayload)
      .expect(200);
    await request(server)
      .post('/api/auth/login')
      .send(registrationPayload)
      .expect(200);

    const blockedLogin = await request(server)
      .post('/api/auth/login')
      .send(registrationPayload)
      .expect(429);
    expect(Number(blockedLogin.headers['retry-after'])).toBeGreaterThan(0);
    expect(authService.login).toHaveBeenCalledTimes(2);

    await new Promise((resolve) => setTimeout(resolve, 550));
    await request(server)
      .post('/api/auth/register')
      .send(registrationPayload)
      .expect(201);

    await request(server)
      .post('/api/auth/register')
      .send({
        email: 'attendee@example.com',
        password: `A1${'x'.repeat(110_000)}`,
      })
      .expect(413);
    expect(authService.register).toHaveBeenCalledTimes(3);
  });

  afterAll(async () => {
    await app.close();
    for (const name of rateLimitEnvNames) {
      const value = originalRateLimitEnv.get(name);
      if (value === undefined) {
        delete process.env[name];
      } else {
        process.env[name] = value;
      }
    }
  });
});
