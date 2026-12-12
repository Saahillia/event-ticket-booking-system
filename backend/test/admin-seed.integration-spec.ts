import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { PrismaClient, Role } from '@prisma/client'
import argon2 from 'argon2'
import { Pool } from 'pg'
import { PrismaPg } from '@prisma/adapter-pg'

const backendRoot = fileURLToPath(new URL('../', import.meta.url))

describe('initial administrator seed (PostgreSQL integration)', () => {
  let prisma: PrismaClient
  let pool: Pool
  const emails: string[] = []

  beforeAll(async () => {
    let databaseUrl: URL
    try {
      databaseUrl = new URL(process.env.DATABASE_URL ?? '')
    } catch {
      throw new Error('Admin seed integration tests require DATABASE_URL.')
    }
    if (
      !['127.0.0.1', 'localhost', '::1'].includes(databaseUrl.hostname) ||
      databaseUrl.port !== '55432' ||
      decodeURIComponent(databaseUrl.pathname.slice(1)) !== 'event_booking_test' ||
      databaseUrl.username !== 'event_booking_test'
    ) {
      throw new Error('Refusing admin seed integration outside the guarded loopback test database.')
    }
    pool = new Pool({ connectionString: databaseUrl.toString() })
    prisma = new PrismaClient({ adapter: new PrismaPg(pool) })
    await prisma.$connect()
  })

  afterEach(async () => {
    if (emails.length > 0) {
      await prisma.user.deleteMany({ where: { email: { in: [...emails] } } })
      emails.length = 0
    }
  })

  afterAll(async () => {
    await prisma?.$disconnect()
    await pool?.end()
  })

  it('synchronizes an existing administrator password from explicit seed credentials', async () => {
    const email = `seed-admin-${randomUUID()}@example.test`
    const oldPassword = `Old-${randomUUID()}!`
    const configuredPassword = `Configured-${randomUUID()}!`
    emails.push(email)
    await prisma.user.create({
      data: {
        email,
        passwordHash: await argon2.hash(oldPassword, { type: argon2.argon2id }),
        role: Role.ADMIN,
      },
    })

    const result = runAdminSeed(email, configuredPassword)
    expect(result.status).toBe(0)

    const persisted = await prisma.user.findUnique({ where: { email } })
    expect(persisted?.role).toBe(Role.ADMIN)
    expect(await argon2.verify(persisted!.passwordHash, configuredPassword)).toBe(true)
    expect(await argon2.verify(persisted!.passwordHash, oldPassword)).toBe(false)
  })

  it('refuses to promote an existing attendee with the configured admin email', async () => {
    const email = `seed-attendee-${randomUUID()}@example.test`
    const password = `Attendee-${randomUUID()}!`
    emails.push(email)
    const passwordHash = await argon2.hash(password, { type: argon2.argon2id })
    await prisma.user.create({
      data: { email, passwordHash, role: Role.ATTENDEE },
    })

    const result = runAdminSeed(email, `Configured-${randomUUID()}!`)
    expect(result.status).not.toBe(0)

    const persisted = await prisma.user.findUnique({ where: { email } })
    expect(persisted?.role).toBe(Role.ATTENDEE)
    expect(persisted?.passwordHash).toBe(passwordHash)
  })
})

function runAdminSeed(email: string, password: string) {
  return spawnSync(process.execPath, ['--import', 'tsx', 'prisma/seed.ts'], {
    cwd: backendRoot,
    env: {
      ...process.env,
      DATABASE_URL: process.env.DATABASE_URL,
      INITIAL_ADMIN_EMAIL: email,
      INITIAL_ADMIN_PASSWORD: password,
    },
    encoding: 'utf8',
  })
}
