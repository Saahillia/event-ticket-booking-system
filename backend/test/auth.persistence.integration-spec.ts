import { randomUUID } from 'node:crypto';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { Role } from '@prisma/client';
import type { INestApplication } from '@nestjs/common';
import { ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const originalJwtSecret = process.env.JWT_SECRET;
const originalRegisterLimit = process.env.AUTH_REGISTER_RATE_LIMIT;
const originalLoginLimit = process.env.AUTH_LOGIN_RATE_LIMIT;
const testJwtSecret = 'p2-auth-integration-secret-with-more-than-32-bytes';

describe('Authentication persistence (PostgreSQL integration)', () => {
  let app: INestApplication<App> | undefined;
  let prisma: PrismaService | undefined;
  let email: string;
  let cleanupEmail: string | undefined;
  const password = 'IntegrationPassword123!';

  beforeAll(async () => {
    let databaseUrl: URL;
    try {
      databaseUrl = new URL(process.env.DATABASE_URL ?? '');
    } catch {
      throw new Error(
        'Authentication integration tests require a test DATABASE_URL.',
      );
    }

    if (
      !['127.0.0.1', 'localhost', '::1'].includes(databaseUrl.hostname) ||
      databaseUrl.port !== '55432' ||
      decodeURIComponent(databaseUrl.pathname.slice(1)) !==
        'event_booking_test' ||
      databaseUrl.username !== 'event_booking_test'
    ) {
      throw new Error(
        'Refusing authentication integration tests outside event_booking_test on loopback port 55432.',
      );
    }

    process.env.JWT_SECRET = testJwtSecret;
    process.env.AUTH_REGISTER_RATE_LIMIT = '100';
    process.env.AUTH_LOGIN_RATE_LIMIT = '100';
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
  });

  beforeEach(() => {
    email = `p2-${randomUUID()}@example.test`;
    cleanupEmail = undefined;
  });

  afterEach(async () => {
    if (cleanupEmail && prisma) {
      await prisma.user.deleteMany({ where: { email: cleanupEmail } });
    }
  });

  afterAll(async () => {
    await app?.close();
    if (originalJwtSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalJwtSecret;
    }
    if (originalRegisterLimit === undefined) {
      delete process.env.AUTH_REGISTER_RATE_LIMIT;
    } else {
      process.env.AUTH_REGISTER_RATE_LIMIT = originalRegisterLimit;
    }
    if (originalLoginLimit === undefined) {
      delete process.env.AUTH_LOGIN_RATE_LIMIT;
    } else {
      process.env.AUTH_LOGIN_RATE_LIMIT = originalLoginLimit;
    }
  });

  it('persists a normalized attendee with an Argon2id hash and returns no hash', async () => {
    const response = await request(app!.getHttpServer())
      .post('/api/auth/register')
      .send({ email: email.toUpperCase(), password })
      .expect(201);
    cleanupEmail = email;

    expect(response.body.user).toEqual({
      id: expect.any(String),
      email,
      role: Role.ATTENDEE,
    });
    expect(response.body.user).not.toHaveProperty('passwordHash');
    expect(response.body.accessToken).toEqual(expect.any(String));

    const storedUser = await prisma!.user.findUnique({ where: { email } });
    expect(storedUser).not.toBeNull();
    expect(storedUser?.role).toBe(Role.ATTENDEE);
    expect(storedUser?.passwordHash).not.toBe(password);
    expect(storedUser?.passwordHash).toMatch(/^\$argon2id\$/);
  });

  it('authenticates against the persisted hash and issues an attendee token', async () => {
    await request(app!.getHttpServer())
      .post('/api/auth/register')
      .send({ email, password })
      .expect(201);
    cleanupEmail = email;

    const response = await request(app!.getHttpServer())
      .post('/api/auth/login')
      .send({ email, password })
      .expect(200);
    const claims = await app!.get(JwtService).verifyAsync<{
      sub: string;
      email: string;
      role: Role;
    }>(response.body.accessToken);

    expect(response.body.user).toEqual({
      id: claims.sub,
      email,
      role: Role.ATTENDEE,
    });
    expect(claims).toMatchObject({ email, role: Role.ATTENDEE });
  });

  it('rejects duplicate registration without creating a second database row', async () => {
    await request(app!.getHttpServer())
      .post('/api/auth/register')
      .send({ email, password })
      .expect(201);
    cleanupEmail = email;

    await request(app!.getHttpServer())
      .post('/api/auth/register')
      .send({ email, password })
      .expect(409);

    expect(await prisma!.user.count({ where: { email } })).toBe(1);
  });

  it('maps a concurrent unique-email race to one success and one conflict', async () => {
    const responses = await Promise.all([
      request(app!.getHttpServer())
        .post('/api/auth/register')
        .send({ email, password }),
      request(app!.getHttpServer())
        .post('/api/auth/register')
        .send({ email, password }),
    ]);

    expect(
      responses
        .map((response) => response.status)
        .sort((left, right) => left - right),
    ).toEqual([201, 409]);
    cleanupEmail = email;
    expect(await prisma!.user.count({ where: { email } })).toBe(1);
  });
});
