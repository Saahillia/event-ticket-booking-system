import { Injectable, OnModuleDestroy, Logger } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);
  private pool?: Pool;

  constructor() {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error('DATABASE_URL environment variable is not defined.');
    }

    const pool = new Pool({
      connectionString,
      max: 1,
      connectionTimeoutMillis: 5_000,
      idleTimeoutMillis: 10_000,
    });
    const adapter = new PrismaPg(pool);

    super({
      adapter,
      log: [],
    });

    this.pool = pool;
  }

  async onModuleDestroy() {
    await this.$disconnect();
    if (this.pool) {
      await this.pool.end();
    }
    this.logger.log('Disconnected from PostgreSQL database.');
  }

  /**
   * Health check method for database readiness.
   * Executes a lightweight read query (SELECT 1).
   */
  async isHealthy(): Promise<boolean> {
    try {
      await this.$queryRaw`SELECT 1`;
      return true;
    } catch {
      this.logger.warn('Database readiness check failed.');
      return false;
    }
  }

  /**
   * Checks that the application tables exist without reading user data or
   * mutating the schema. Connectivity alone is not enough for readiness.
   */
  async isSchemaReady(): Promise<boolean> {
    try {
      const [tables] = await this.$queryRaw<
        Array<{ users: boolean; events: boolean; bookings: boolean }>
      >`SELECT
        to_regclass('public.users') IS NOT NULL AS users,
        to_regclass('public.events') IS NOT NULL AS events,
        to_regclass('public.bookings') IS NOT NULL AS bookings`;

      return (
        tables?.users === true &&
        tables.events === true &&
        tables.bookings === true
      );
    } catch {
      this.logger.warn('Database schema readiness check failed.');
      return false;
    }
  }
}
