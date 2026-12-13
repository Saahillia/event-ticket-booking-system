import { Injectable } from '@nestjs/common';
import { PrismaService } from './prisma/prisma.service.js';

@Injectable()
export class AppService {
  constructor(private readonly prisma: PrismaService) {}

  getHealth() {
    return {
      status: 'ok',
      service: 'event-booking-api',
    } as const;
  }

  async getReadiness() {
    const isDbConnected = await this.prisma.isHealthy();
    if (!isDbConnected) {
      return {
        status: 'degraded',
        database: 'disconnected',
        schema: 'unknown',
      } as const;
    }

    const isSchemaReady = await this.prisma.isSchemaReady();
    return {
      status: isSchemaReady ? 'ok' : 'degraded',
      database: 'connected',
      schema: isSchemaReady ? 'ready' : 'missing',
    };
  }
}
