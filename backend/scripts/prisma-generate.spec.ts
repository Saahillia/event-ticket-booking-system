import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const backendDirectory = fileURLToPath(new URL('..', import.meta.url));

describe('Prisma Client generation', () => {
  it('builds the generated client without a database URL', () => {
    const environment: NodeJS.ProcessEnv = {
      ...process.env,
      DOTENV_CONFIG_PATH: process.platform === 'win32' ? 'NUL' : '/dev/null',
    };
    delete environment.DATABASE_URL;

    const command = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm';
    const result = spawnSync(command, ['run', 'prisma:generate'], {
      cwd: backendDirectory,
      env: environment,
      encoding: 'utf8',
      shell: process.platform === 'win32',
    });

    expect(result.error).toBeUndefined();
    expect(result.status, result.stderr || result.stdout).toBe(0);
    expect(result.stdout).toContain('Generated Prisma Client');
  });
});
