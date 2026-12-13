import { Category, Prisma, Role } from '@prisma/client';
import { PrismaService } from '../src/prisma/prisma.service.js';

describe('PostgreSQL persistence constraints', () => {
  let prisma: PrismaService;

  beforeAll(async () => {
    const databaseUrl = new URL(process.env.DATABASE_URL ?? '');
    expect(['127.0.0.1', 'localhost', '::1']).toContain(databaseUrl.hostname);
    expect(databaseUrl.port).toBe('55432');
    expect(decodeURIComponent(databaseUrl.pathname.slice(1))).toBe('event_booking_test');
    expect(databaseUrl.username).toBe('event_booking_test');

    prisma = new PrismaService();
    await prisma.$connect();
  });

  beforeEach(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    if (prisma) await prisma.onModuleDestroy();
  });

  async function createUser() {
    return prisma.user.create({
      data: {
        email: 'integration@example.test',
        passwordHash: 'test-hash-not-a-credential',
        role: Role.ATTENDEE,
      },
    });
  }

  async function createEvent(overrides: Partial<Prisma.EventCreateInput> = {}) {
    return prisma.event.create({
      data: {
        eventCode: 'TEST-1',
        name: 'Integration Event',
        venue: 'Test Venue',
        category: Category.CONCERT,
        startsAt: new Date(Date.now() + 86_400_000),
        ticketPrice: new Prisma.Decimal('12.50'),
        availableTickets: 4,
        ...overrides,
      },
    });
  }

  it('applies migrations and persists valid user, event, booking, and price snapshot rows', async () => {
    const user = await createUser();
    const event = await createEvent();

    const booking = await prisma.booking.create({
      data: {
        userId: user.id,
        eventId: event.id,
        ticketCount: 2,
        unitPriceAtBooking: event.ticketPrice,
        totalPrice: new Prisma.Decimal('25.00'),
      },
    });

    expect(booking.totalPrice.toFixed(2)).toBe('25.00');
    expect(await prisma.booking.count()).toBe(1);
  });

  it('reports readiness for a live PostgreSQL connection and degrades when it is unavailable', async () => {
    expect(await prisma.isHealthy()).toBe(true);
    expect(await prisma.isSchemaReady()).toBe(true);

    const configuredTestUrl = process.env.DATABASE_URL;
    process.env.DATABASE_URL =
      'postgresql://event_booking_test@127.0.0.1:1/event_booking_test?connect_timeout=1';
    const unavailablePrisma = new PrismaService();

    try {
      expect(await unavailablePrisma.isHealthy()).toBe(false);
    } finally {
      await unavailablePrisma.onModuleDestroy();
      process.env.DATABASE_URL = configuredTestUrl;
    }
  });

  it('rejects negative event inventory and ticket prices in PostgreSQL', async () => {
    await expect(createEvent({ availableTickets: -1 })).rejects.toThrow();
    await expect(createEvent({ ticketPrice: new Prisma.Decimal('-0.01') })).rejects.toThrow();
  });

  it('rejects event codes outside the documented uppercase format in PostgreSQL', async () => {
    await expect(createEvent({ eventCode: 'bad' })).rejects.toThrow();
  });

  it('enforces unique user emails and event codes in PostgreSQL', async () => {
    await createUser();
    await expect(createUser()).rejects.toThrow();

    await createEvent();
    await expect(createEvent()).rejects.toThrow();
  });

  it('rejects nonpositive ticket counts and negative booking price snapshots in PostgreSQL', async () => {
    const user = await createUser();
    const event = await createEvent();

    await expect(
      prisma.booking.create({
        data: {
          userId: user.id,
          eventId: event.id,
          ticketCount: 0,
          unitPriceAtBooking: event.ticketPrice,
          totalPrice: new Prisma.Decimal('0.00'),
        },
      }),
    ).rejects.toThrow();

    await expect(
      prisma.booking.create({
        data: {
          userId: user.id,
          eventId: event.id,
          ticketCount: 1,
          unitPriceAtBooking: new Prisma.Decimal('-0.01'),
          totalPrice: new Prisma.Decimal('-0.01'),
        },
      }),
    ).rejects.toThrow();

    await expect(
      prisma.booking.create({
        data: {
          userId: user.id,
          eventId: event.id,
          ticketCount: 2,
          unitPriceAtBooking: event.ticketPrice,
          totalPrice: new Prisma.Decimal('24.99'),
        },
      }),
    ).rejects.toThrow();
  });

  it('preserves user and event rows while bookings reference them', async () => {
    const user = await createUser();
    const event = await createEvent();
    await prisma.booking.create({
      data: {
        userId: user.id,
        eventId: event.id,
        ticketCount: 1,
        unitPriceAtBooking: event.ticketPrice,
        totalPrice: event.ticketPrice,
      },
    });

    await expect(prisma.user.delete({ where: { id: user.id } })).rejects.toThrow();
    await expect(prisma.event.delete({ where: { id: event.id } })).rejects.toThrow();
  });
});
