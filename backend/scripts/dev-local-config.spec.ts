import {
  LOCAL_DATABASE_ENV,
  LOCAL_DATABASE_URL,
  assertLocalDatabaseUrl,
  prepareLocalDatabase,
} from './dev-local-config.mjs';

describe('local development database guard', () => {
  it('accepts only the exact loopback development database', () => {
    expect(() => assertLocalDatabaseUrl(LOCAL_DATABASE_URL)).not.toThrow();
    expect(() =>
      assertLocalDatabaseUrl(
        'postgresql://user:password@remote.example:5432/event_booking',
      ),
    ).toThrow('Refusing local development migration');
    expect(() =>
      assertLocalDatabaseUrl(
        'postgresql://event_booking:local-only-change-me@127.0.0.1:5433/event_booking',
      ),
    ).toThrow('Refusing local development migration');
  });

  it('starts Compose and migrates using the fixed local URL before returning', async () => {
    const run = vi.fn().mockReturnValue({ status: 0 });

    await prepareLocalDatabase({ run, delay: vi.fn() });

    expect(run).toHaveBeenNthCalledWith(
      1,
      'docker',
      ['info', '--format', '{{.ServerVersion}}'],
      expect.any(Object),
    );
    expect(run).toHaveBeenNthCalledWith(
      2,
      'docker',
      [
        'compose',
        '--project-name',
        'incubyte',
        '-f',
        '../docker-compose.yml',
        'up',
        '-d',
        'postgres',
      ],
      expect.objectContaining({
        env: expect.objectContaining({
          DATABASE_URL: LOCAL_DATABASE_URL,
          POSTGRES_DB: 'event_booking',
          POSTGRES_USER: 'event_booking',
        }),
      }),
    );
    expect(run).toHaveBeenNthCalledWith(
      3,
      'pnpm',
      ['exec', 'prisma', 'migrate', 'deploy'],
      expect.objectContaining({
        env: expect.objectContaining({ DATABASE_URL: LOCAL_DATABASE_URL }),
      }),
    );
  });

  it('uses the named Podman database if Docker Engine is not available', async () => {
    const run = vi
      .fn()
      .mockReturnValueOnce({ status: 1 })
      .mockReturnValueOnce({ status: 0 })
      .mockReturnValueOnce({ status: 0 })
      .mockReturnValueOnce({ status: 0 });

    await prepareLocalDatabase({ run, delay: vi.fn() });

    expect(run).toHaveBeenNthCalledWith(
      2,
      'podman',
      ['info', '--format', '{{.Host.OCIRuntime.Name}}'],
      expect.any(Object),
    );
    expect(run).toHaveBeenNthCalledWith(
      3,
      'podman',
      ['start', 'incubyte-postgres'],
      expect.any(Object),
    );
    expect(run).toHaveBeenNthCalledWith(
      4,
      'pnpm',
      ['exec', 'prisma', 'migrate', 'deploy'],
      expect.any(Object),
    );
  });

  it('does not migrate when Docker Compose cannot start', async () => {
    const run = vi
      .fn()
      .mockReturnValueOnce({ status: 0 })
      .mockReturnValueOnce({ status: 1 });

    await expect(prepareLocalDatabase({ run })).rejects.toThrow(
      'Docker Compose could not start local PostgreSQL',
    );
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('retries local migration readiness a bounded number of times', async () => {
    const run = vi
      .fn()
      .mockReturnValueOnce({ status: 0 })
      .mockReturnValueOnce({ status: 0 })
      .mockReturnValueOnce({ status: 1 })
      .mockReturnValueOnce({ status: 0 });

    const delay = vi.fn();
    await prepareLocalDatabase({ run, delay, attempts: 2 });

    expect(run).toHaveBeenCalledTimes(4);
    expect(delay).toHaveBeenCalledOnce();
    expect(LOCAL_DATABASE_ENV.DATABASE_URL).toBe(LOCAL_DATABASE_URL);
  });
});
