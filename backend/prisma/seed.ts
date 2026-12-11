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

  if (!existing) {
    const passwordHash = await hashPassword(credentials.password);
    await prisma.user.create({
      data: {
        email: credentials.email,
        passwordHash,
        role: Role.ADMIN,
      },
    });
    console.log('Initial administrator account created.');
  } else {
    console.log('Initial administrator account already exists.');
  }
}

try {
  await seed();
} finally {
  await prisma.$disconnect();
  await pool.end();
}
