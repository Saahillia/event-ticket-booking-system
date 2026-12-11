import { describe, expect, it } from 'vitest';
import { Argon2PasswordHasher } from './password-hasher.js';

describe('Argon2PasswordHasher', () => {
  const hasher = new Argon2PasswordHasher();

  it('hashes passwords with the configured Argon2id parameters', async () => {
    const hash = await hasher.hash('Password123!');

    expect(hash).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    expect(hash).not.toContain('Password123!');
    await expect(hasher.verify(hash, 'Password123!')).resolves.toBe(true);
    await expect(hasher.verify(hash, 'WrongPassword123!')).resolves.toBe(false);
  });
});
