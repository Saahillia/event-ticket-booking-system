import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import { seedDemoEvents } from './demo-events.js';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error(
    'DATABASE_URL is required to seed local demonstration events.',
  );
}

let databaseUrl: URL;
try {
  databaseUrl = new URL(connectionString);
} catch {
  throw new Error('DATABASE_URL must be a valid local PostgreSQL URL.');
}
const databaseName = decodeURIComponent(databaseUrl.pathname.slice(1));
const isLocalHost = ['127.0.0.1', 'localhost', '::1'].includes(
  databaseUrl.hostname,
);
const isLocalDatabase = databaseName === 'event_booking';
const isGuardedTestDatabase =
  databaseName === 'event_booking_test' && databaseUrl.port === '55432';

if (!isLocalHost || (!isLocalDatabase && !isGuardedTestDatabase)) {
  throw new Error(
    'Refusing demo-event seed: use only event_booking on loopback or the guarded event_booking_test database.',
  );
}

const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

try {
  const insertedCount = await seedDemoEvents(prisma);

  console.log(
    `Inserted ${insertedCount} demonstration events; existing event codes were left unchanged.`,
  );
} finally {
  await prisma.$disconnect();
  await pool.end();
}
