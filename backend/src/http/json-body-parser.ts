import type { NestExpressApplication } from '@nestjs/platform-express';

export const JSON_BODY_LIMIT = '100kb';

export function configureJsonBodyParser(app: NestExpressApplication): void {
  app.useBodyParser('json', { limit: JSON_BODY_LIMIT });
}
