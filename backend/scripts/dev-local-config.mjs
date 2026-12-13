import { spawnSync } from 'node:child_process';

export const LOCAL_DATABASE_URL =
  'postgresql://event_booking:local-only-change-me@127.0.0.1:5432/event_booking?schema=public';

export const LOCAL_DATABASE_ENV = Object.freeze({
  DATABASE_URL: LOCAL_DATABASE_URL,
  POSTGRES_USER: 'event_booking',
  POSTGRES_PASSWORD: 'local-only-change-me',
  POSTGRES_DB: 'event_booking',
});

export function assertLocalDatabaseUrl(connectionString) {
  let databaseUrl;
  try {
    databaseUrl = new URL(connectionString);
  } catch {
    throw new Error('Local development requires a valid loopback PostgreSQL URL.');
  }

  if (
    !['postgres:', 'postgresql:'].includes(databaseUrl.protocol) ||
    databaseUrl.hostname !== '127.0.0.1' ||
    databaseUrl.port !== '5432' ||
    decodeURIComponent(databaseUrl.pathname.slice(1)) !== 'event_booking' ||
    databaseUrl.username !== 'event_booking' ||
    databaseUrl.password !== 'local-only-change-me'
  ) {
    throw new Error(
      'Refusing local development migration outside event_booking on 127.0.0.1:5432.',
    );
  }
}

export async function prepareLocalDatabase({
  run = runCommand,
  delay = (milliseconds) =>
    new Promise((resolve) => setTimeout(resolve, milliseconds)),
  attempts = 15,
} = {}) {
  assertLocalDatabaseUrl(LOCAL_DATABASE_URL);

  const localEnv = { ...process.env, ...LOCAL_DATABASE_ENV };
  const docker = run('docker', ['info', '--format', '{{.ServerVersion}}'], {
    env: localEnv,
  });
  if (docker.status === 0) {
    const compose = run(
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
      { env: localEnv },
    );
    if (compose.status !== 0) {
      throw new Error(
        'Docker Compose could not start local PostgreSQL. Check the local Compose service and retry pnpm dev.',
      );
    }
  } else {
    const podman = run(
      'podman',
      ['info', '--format', '{{.Host.OCIRuntime.Name}}'],
      { env: localEnv },
    );
    if (podman.status !== 0) {
      throw new Error(
        'Neither Docker Engine nor Podman is available. Start a local container runtime and retry pnpm dev.',
      );
    }

    const started = run('podman', ['start', 'incubyte-postgres'], {
      env: localEnv,
    });
    if (started.status !== 0) {
      const created = run(
        'podman',
        [
          'run',
          '--detach',
          '--name',
          'incubyte-postgres',
          '--publish',
          '127.0.0.1:5432:5432',
          '--env',
          'POSTGRES_USER=event_booking',
          '--env',
          'POSTGRES_PASSWORD=local-only-change-me',
          '--env',
          'POSTGRES_DB=event_booking',
          '--volume',
          'incubyte_postgres_data:/var/lib/postgresql/data:Z',
          'docker.io/library/postgres:17-alpine',
        ],
        { env: localEnv },
      );
      if (created.status !== 0) {
        throw new Error(
          'Could not start local PostgreSQL with Podman. Check the incubyte-postgres container and retry pnpm dev.',
        );
      }
    }
  }

  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const migration = run(
      'pnpm',
      ['exec', 'prisma', 'migrate', 'deploy'],
      { env: { ...process.env, ...LOCAL_DATABASE_ENV } },
    );
    if (migration.status === 0) return;
    if (attempt < attempts - 1) await delay(1000);
  }

  throw new Error(
    'Local PostgreSQL did not become ready or migrations failed. Check Docker Compose, then retry pnpm dev.',
  );
}

function runCommand(command, args, options) {
  const result = spawnSync(command, args, {
    cwd: new URL('..', import.meta.url),
    env: options.env,
    encoding: 'utf8',
    stdio: 'ignore',
  });

  if (result.error) return { status: 1 };
  return { status: result.status ?? 1 };
}
