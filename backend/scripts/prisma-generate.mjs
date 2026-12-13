import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const backendDirectory = fileURLToPath(new URL('..', import.meta.url));
const generationDatabaseUrl =
  'postgresql://prisma_generate:prisma_generate@127.0.0.1:5432/prisma_generate?schema=public';

const command = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm';
const result = spawnSync(command, ['exec', 'prisma', 'generate'], {
  cwd: backendDirectory,
  env: { ...process.env, DATABASE_URL: generationDatabaseUrl },
  stdio: 'inherit',
  shell: process.platform === 'win32',
});

if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
