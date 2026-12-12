import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { LOCAL_DATABASE_ENV, prepareLocalDatabase } from './dev-local-config.mjs';

const scriptPath = fileURLToPath(import.meta.url);
const backendDirectory = fileURLToPath(new URL('..', import.meta.url));

export async function startLocalDevelopment() {
  await prepareLocalDatabase();

  const nestArgs = ['exec', 'nest', 'start'];
  if (process.argv.includes('--debug')) nestArgs.push('--debug');
  nestArgs.push('--watch');
  const child = spawn('pnpm', nestArgs, {
    cwd: backendDirectory,
    env: { ...process.env, ...LOCAL_DATABASE_ENV },
    stdio: 'inherit',
  });

  process.once('SIGINT', () => child.kill('SIGINT'));
  process.once('SIGTERM', () => child.kill('SIGTERM'));

  return new Promise((resolveExit) => {
    child.once('error', () => {
      console.error('Could not start the local NestJS development server.');
      resolveExit(1);
    });
    child.once('exit', (code, signal) => {
      resolveExit(code ?? (signal ? 1 : 0));
    });
  });
}

if (process.argv[1] && resolve(process.argv[1]) === scriptPath) {
  try {
    process.exitCode = await startLocalDevelopment();
  } catch (error) {
    console.error(
      error instanceof Error
        ? error.message
        : 'Local backend startup failed. Check Docker Compose and retry.',
    );
    process.exitCode = 1;
  }
}
