import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const backendRoot = fileURLToPath(new URL('../', import.meta.url));
const envPath = fileURLToPath(new URL('../.env.test', import.meta.url));
const result = dotenv.config({ path: envPath, quiet: true });

if (result.error) {
  throw new Error('Copy backend/test.env.example to backend/.env.test before running PostgreSQL tests.');
}

const databaseUrl = process.env.DATABASE_URL;
let parsedUrl;
try {
  parsedUrl = new URL(databaseUrl);
} catch {
  throw new Error('PostgreSQL integration tests require a valid DATABASE_URL.');
}

const databaseName = decodeURIComponent(parsedUrl.pathname.slice(1));
const allowedHosts = new Set(['127.0.0.1', 'localhost', '::1']);
if (
  !['postgres:', 'postgresql:'].includes(parsedUrl.protocol) ||
  !allowedHosts.has(parsedUrl.hostname) ||
  parsedUrl.port !== '55432' ||
  databaseName !== 'event_booking_test' ||
  parsedUrl.username !== 'event_booking_test'
) {
  throw new Error(
    'Refusing PostgreSQL tests: DATABASE_URL must target event_booking_test on loopback port 55432.',
  );
}

function runPnpm(args) {
  const executable = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm';
  const child = spawnSync(executable, args, {
    cwd: backendRoot,
    env: process.env,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });

  if (child.error) throw child.error;
  if (child.status !== 0) process.exit(child.status ?? 1);
}

runPnpm(['exec', 'prisma', 'migrate', 'deploy']);
runPnpm(['exec', 'vitest', 'run', '--config', 'vitest.config.integration.ts']);
