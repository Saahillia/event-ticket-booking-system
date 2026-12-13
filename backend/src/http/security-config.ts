import { createRequire } from 'node:module';
import type { RequestHandler } from 'express';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { HelmetOptions } from 'helmet';

const DEFAULT_WEB_ORIGIN = 'http://localhost:5173';
const require = createRequire(import.meta.url);
type HelmetFactory = (options?: Readonly<HelmetOptions>) => RequestHandler;
const helmet = require('helmet') as HelmetFactory;

export function getAllowedWebOrigin(value = process.env.WEB_ORIGIN): string {
  const origin = value ?? DEFAULT_WEB_ORIGIN;
  let parsed: URL;

  try {
    parsed = new URL(origin);
  } catch {
    throw new Error('WEB_ORIGIN must be one exact HTTP(S) origin.');
  }

  if (
    !['http:', 'https:'].includes(parsed.protocol) ||
    parsed.origin !== origin ||
    parsed.username.length > 0 ||
    parsed.password.length > 0
  ) {
    throw new Error('WEB_ORIGIN must be one exact HTTP(S) origin.');
  }

  return origin;
}

export function configureHttpSecurity(
  app: NestExpressApplication,
  webOrigin = getAllowedWebOrigin(),
): void {
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'none'"],
          baseUri: ["'none'"],
          frameAncestors: ["'none'"],
          formAction: ["'none'"],
          objectSrc: ["'none'"],
        },
      },
      frameguard: { action: 'deny' },
      referrerPolicy: { policy: 'no-referrer' },
      hsts: false,
    }),
  );

  app.enableCors({
    origin: (requestOrigin, callback) => {
      callback(null, requestOrigin === webOrigin);
    },
    credentials: false,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Authorization', 'Content-Type'],
    exposedHeaders: ['Retry-After', 'X-Request-Id'],
    maxAge: 600,
  });
}
