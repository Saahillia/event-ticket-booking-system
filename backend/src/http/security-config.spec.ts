import { afterEach, describe, expect, it, vi } from 'vitest';
import { getAllowedWebOrigin } from './security-config.js';

describe('getAllowedWebOrigin', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('uses the local SPA origin when no value is configured', () => {
    expect(getAllowedWebOrigin(undefined)).toBe('http://localhost:5173');
  });

  it('accepts one exact HTTPS origin', () => {
    expect(getAllowedWebOrigin('https://events.example')).toBe(
      'https://events.example',
    );
  });

  it.each([
    '*',
    'not a URL',
    'https://events.example/path',
    'https://user:password@events.example',
  ])('rejects an unsafe or malformed origin (%s)', (origin) => {
    expect(() => getAllowedWebOrigin(origin)).toThrow(
      'WEB_ORIGIN must be one exact HTTP(S) origin.',
    );
  });
});
