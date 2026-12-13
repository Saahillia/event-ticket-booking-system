import { Test } from '@nestjs/testing';
import { getStorageToken } from '@nestjs/throttler';
import { AppModule } from '../app.module.js';
import { PrismaService } from '../prisma/prisma.service.js';

describe('production rate-limit storage configuration', () => {
  const originalEnvironment = new Map<string, string | undefined>();

  beforeEach(() => {
    for (const name of ['RATE_LIMIT_STORAGE', 'JWT_SECRET']) {
      originalEnvironment.set(name, process.env[name]);
    }
    process.env.RATE_LIMIT_STORAGE = 'postgres';
    process.env.JWT_SECRET = 'rate-limit-storage-test-jwt-secret-32-bytes';
  });

  afterEach(() => {
    for (const [name, value] of originalEnvironment) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
    originalEnvironment.clear();
  });

  it('uses a PostgreSQL-backed store when production storage is selected', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue({})
      .compile();

    try {
      const storage = moduleRef.get(getStorageToken(), { strict: false });
      expect(storage.constructor.name).toBe('PostgresThrottlerStorage');
    } finally {
      await moduleRef.close();
    }
  });
});
