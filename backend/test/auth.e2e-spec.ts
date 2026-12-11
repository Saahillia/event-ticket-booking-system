import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import {
  PASSWORD_HASHER,
  type IPasswordHasher,
} from '../src/auth/password-hasher.js';
import { Role } from '@prisma/client';

const originalJwtSecret = process.env.JWT_SECRET;
const originalRegisterLimit = process.env.AUTH_REGISTER_RATE_LIMIT;
const originalLoginLimit = process.env.AUTH_LOGIN_RATE_LIMIT;

describe('AuthController (e2e)', () => {
  let app: INestApplication<App>;
  const mockUsers = new Map<
    string,
    { id: string; email: string; passwordHash: string; role: Role }
  >();

  const fakePrismaService = {
    isHealthy: vi.fn().mockResolvedValue(true),
    user: {
      findUnique: vi.fn(({ where: { email } }) => {
        return Promise.resolve(mockUsers.get(email) ?? null);
      }),
      create: vi.fn(({ data: { email, passwordHash, role } }) => {
        const newUser = {
          id: `uuid-${Date.now()}`,
          email,
          passwordHash,
          role: role ?? Role.ATTENDEE,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        mockUsers.set(email, newUser);
        return Promise.resolve(newUser);
      }),
    },
  };

  const fakePasswordHasher: IPasswordHasher = {
    hash: vi.fn((pw: string) => Promise.resolve(`mock_hash_for_${pw}`)),
    verify: vi.fn((hash: string, plain: string) =>
      Promise.resolve(hash === `mock_hash_for_${plain}`),
    ),
  };

  beforeAll(async () => {
    process.env.JWT_SECRET = 'test-only-jwt-secret-with-at-least-32-bytes';
    process.env.AUTH_REGISTER_RATE_LIMIT = '100';
    process.env.AUTH_LOGIN_RATE_LIMIT = '100';
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(fakePrismaService)
      .overrideProvider(PASSWORD_HASHER)
      .useValue(fakePasswordHasher)
      .compile();

    app = moduleFixture.createNestApplication();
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
    mockUsers.clear();
  });

  describe('POST /api/auth/register', () => {
    it('successfully registers an attendee and issues token', () => {
      return request(app.getHttpServer())
        .post('/api/auth/register')
        .send({
          email: 'attendee@example.com',
          password: 'Password123!',
        })
        .expect(201)
        .expect((res) => {
          expect(res.body.user).toEqual({
            id: expect.any(String),
            email: 'attendee@example.com',
            role: 'ATTENDEE',
          });
          expect(res.body.accessToken).toBeDefined();
        });
    });

    it('rejects duplicate email with 409 Conflict', async () => {
      mockUsers.set('existing@example.com', {
        id: 'user-1',
        email: 'existing@example.com',
        passwordHash: 'hash',
        role: Role.ATTENDEE,
      });

      return request(app.getHttpServer())
        .post('/api/auth/register')
        .send({
          email: 'existing@example.com',
          password: 'Password123!',
        })
        .expect(409);
    });

    it('rejects privilege escalation attempts if role is passed in request body', () => {
      return request(app.getHttpServer())
        .post('/api/auth/register')
        .send({
          email: 'attacker@example.com',
          password: 'Password123!',
          role: 'ADMIN',
        })
        .expect(400);
    });

    it('rejects invalid password format (under 8 chars or no numbers)', () => {
      return request(app.getHttpServer())
        .post('/api/auth/register')
        .send({
          email: 'user@example.com',
          password: 'short',
        })
        .expect(400);
    });

    it('rejects passwords over the configured input bound', () => {
      return request(app.getHttpServer())
        .post('/api/auth/register')
        .send({
          email: 'user@example.com',
          password: `A1${'x'.repeat(127)}`,
        })
        .expect(400)
        .expect((res) => {
          expect(res.body.message).toContain(
            'password must be shorter than or equal to 128 characters',
          );
        });
    });

    it('rejects emails over the configured input bound', () => {
      return request(app.getHttpServer())
        .post('/api/auth/register')
        .send({
          email: `${'a'.repeat(245)}@example.com`,
          password: 'Password123!',
        })
        .expect(400)
        .expect((res) => {
          expect(res.body.message).toContain(
            'email must be shorter than or equal to 254 characters',
          );
        });
    });
  });

  describe('POST /api/auth/login', () => {
    it('successfully logs in and returns token', async () => {
      mockUsers.set('user@example.com', {
        id: 'user-1',
        email: 'user@example.com',
        passwordHash: 'mock_hash_for_Secret123!',
        role: Role.ATTENDEE,
      });

      return request(app.getHttpServer())
        .post('/api/auth/login')
        .send({
          email: 'user@example.com',
          password: 'Secret123!',
        })
        .expect(200)
        .expect((res) => {
          expect(res.body.user.email).toBe('user@example.com');
          expect(res.body.accessToken).toBeDefined();
        });
    });

    it('rejects unknown email with 401 Unauthorized', () => {
      return request(app.getHttpServer())
        .post('/api/auth/login')
        .send({
          email: 'unknown@example.com',
          password: 'Secret123!',
        })
        .expect(401);
    });

    it('rejects wrong password with 401 Unauthorized', async () => {
      mockUsers.set('user@example.com', {
        id: 'user-1',
        email: 'user@example.com',
        passwordHash: 'mock_hash_for_Secret123!',
        role: Role.ATTENDEE,
      });

      return request(app.getHttpServer())
        .post('/api/auth/login')
        .send({
          email: 'user@example.com',
          password: 'WrongPassword!',
        })
        .expect(401);
    });

    it('rejects login passwords over the configured input bound', () => {
      return request(app.getHttpServer())
        .post('/api/auth/login')
        .send({
          email: 'user@example.com',
          password: `A1${'x'.repeat(127)}`,
        })
        .expect(400)
        .expect((res) => {
          expect(res.body.message).toContain(
            'password must be shorter than or equal to 128 characters',
          );
        });
    });
  });

  afterAll(async () => {
    await app.close();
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
});
