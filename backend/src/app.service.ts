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
    const isDbReady = await this.prisma.isHealthy();
    return {
      status: isDbReady ? 'ok' : 'degraded',
      database: isDbReady ? 'connected' : 'disconnected',
    };
  }
}
