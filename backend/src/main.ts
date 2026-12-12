import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { AppModule } from './app.module.js';
import { AppService } from './app.service.js';
import { configureJsonBodyParser } from './http/json-body-parser.js';
import { configureHttpSecurity } from './http/security-config.js';
import { requestContextMiddleware } from './http/request-context.middleware.js';
import { SafeExceptionFilter } from './http/safe-exception.filter.js';
import { configureHttpServerTimeouts } from './http/http-server-timeouts.js';

const envFilePath = fileURLToPath(new URL('../.env', import.meta.url));

if (existsSync(envFilePath)) {
  process.loadEnvFile(envFilePath);
}

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: false,
  });
  configureHttpServerTimeouts(app.getHttpServer());
  app.set('trust proxy', false);
  app.use(requestContextMiddleware);
  configureJsonBodyParser(app);
  configureHttpSecurity(app);
  const logger = new Logger('Bootstrap');
  const port = Number(process.env.PORT ?? 3000);
  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new SafeExceptionFilter());
  await app.listen(port);
  logger.log('Backend is live and accepting HTTP requests.');
  logger.log(`API is listening on port ${port}`);
  logger.log(`Liveness check: http://localhost:${port}/api/health`);
  logger.log(`Readiness check: http://localhost:${port}/api/health/ready`);

  const readiness = await app.get(AppService).getReadiness();
  if (readiness.status === 'ok') {
    logger.log('Database and application schema readiness: ready.');
  } else {
    logger.warn(
      `Application readiness is degraded (${readiness.database}; schema ${readiness.schema}). The API is live, but database-backed requests are not ready.`,
    );
  }
}

await bootstrap();
