import { PrismaClient, Role } from '@prisma/client';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import { getInitialAdminCredentials } from './seed-config.js';
import { hashPassword } from '../src/auth/password-hasher.js';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL is required to run seed script.');
}

const credentials = getInitialAdminCredentials();
const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function seed() {
  const existing = await prisma.user.findUnique({
    where: { email: credentials.email },
  });

  if (existing && existing.role !== Role.ADMIN) {
    throw new Error(
      'Cannot provision administrator: the configured email belongs to a non-admin account.',
    );
  }

  const passwordHash = await hashPassword(credentials.password);
  if (!existing) {
    await prisma.user.create({
      data: {
        email: credentials.email,
        passwordHash,
        role: Role.ADMIN,
      },
    });
    console.log('Initial administrator account created.');
  } else {
    await prisma.user.update({
      where: { email: credentials.email },
      data: { passwordHash },
    });
    console.log('Initial administrator credentials synchronized.');
  }
}

try {
  await seed();
} finally {
  await prisma.$disconnect();
  await pool.end();
}
