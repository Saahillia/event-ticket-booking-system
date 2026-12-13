import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

describe('local development startup contract', () => {
  it('routes both backend watch commands through the local database guard', () => {
    const packageJson = JSON.parse(
      readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
    ) as { scripts: Record<string, string> };

    expect(packageJson.scripts.dev).toBe('node scripts/dev-local.mjs');
    expect(packageJson.scripts['start:dev']).toBe('node scripts/dev-local.mjs');
    expect(packageJson.scripts['start:debug']).toBe(
      'node scripts/dev-local.mjs --debug',
    );
    expect(fileURLToPath(new URL('./dev-local.mjs', import.meta.url))).toContain(
      '/backend/scripts/dev-local.mjs',
    );
  });
});
