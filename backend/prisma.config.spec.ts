import { afterAll, describe, expect, it } from 'vitest'

const originalDatabaseUrl = process.env.DATABASE_URL
process.env.DATABASE_URL ??=
  'postgresql://event_booking:local-only-change-me@127.0.0.1:5432/event_booking?schema=public'

const { default: prismaConfig } = await import('./prisma.config.js')

afterAll(() => {
  if (originalDatabaseUrl === undefined) delete process.env.DATABASE_URL
  else process.env.DATABASE_URL = originalDatabaseUrl
})

describe('Prisma seed configuration', () => {
  it('runs the explicitly configured administrator seed through Prisma 7', () => {
    expect(prismaConfig.migrations?.seed).toBe(
      'node --import tsx prisma/seed.ts',
    )
  })
})
