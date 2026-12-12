import { Category } from '@prisma/client';
import { DEMO_EVENTS, seedDemoEvents } from '../prisma/demo-events.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

describe('demonstration event seed (PostgreSQL integration)', () => {
  let prisma: PrismaService;
  const demoCodes = DEMO_EVENTS.map((event) => event.eventCode);
  const customCode = 'CUSTOM-SEED-CHECK';

  beforeAll(async () => {
    const databaseUrl = new URL(process.env.DATABASE_URL ?? '');
    if (
      !['127.0.0.1', 'localhost', '::1'].includes(databaseUrl.hostname) ||
      databaseUrl.port !== '55432' ||
      decodeURIComponent(databaseUrl.pathname.slice(1)) !==
        'event_booking_test' ||
      databaseUrl.username !== 'event_booking_test'
    ) {
      throw new Error(
        'Refusing demo seed integration test outside event_booking_test on loopback port 55432.',
      );
    }

    prisma = new PrismaService();
    await prisma.$connect();
    await prisma.event.deleteMany({
      where: { eventCode: { in: [...demoCodes, customCode] } },
    });
  });

  afterAll(async () => {
    if (!prisma) return;
    await prisma.event.deleteMany({
      where: { eventCode: { in: [...demoCodes, customCode] } },
    });
    await prisma.onModuleDestroy();
  });

  it('inserts repeatable demo rows without overwriting an organizer event or admin edits', async () => {
    const organizerEvent = await prisma.event.create({
      data: {
        eventCode: customCode,
        name: 'Organizer-owned listing',
        venue: 'Local test venue',
        category: Category.CONFERENCE,
        startsAt: new Date('2027-01-01T10:00:00.000Z'),
        ticketPrice: '10.00',
        availableTickets: 12,
      },
    });

    expect(await seedDemoEvents(prisma)).toBe(DEMO_EVENTS.length);
    expect(await seedDemoEvents(prisma)).toBe(0);

    await prisma.event.update({
      where: { eventCode: 'DEMO-LOLLA-27' },
      data: { ticketPrice: '1234.56', availableTickets: 7 },
    });

    expect(await seedDemoEvents(prisma)).toBe(0);
    expect(
      await prisma.event.count({ where: { eventCode: { in: demoCodes } } }),
    ).toBe(DEMO_EVENTS.length);
    const preservedOrganizerEvent = await prisma.event.findUnique({
      where: { id: organizerEvent.id },
    });
    expect(preservedOrganizerEvent?.name).toBe('Organizer-owned listing');
    expect(preservedOrganizerEvent?.ticketPrice.toFixed(2)).toBe('10.00');

    const preservedAdminEdit = await prisma.event.findUnique({
      where: { eventCode: 'DEMO-LOLLA-27' },
    });
    expect(preservedAdminEdit?.availableTickets).toBe(7);
  });

  it('provides at least three distinct listings in every supported category', () => {
    expect(DEMO_EVENTS).toHaveLength(15);
    for (const category of Object.values(Category)) {
      expect(
        DEMO_EVENTS.filter((event) => event.category === category).length,
        `${category} demo catalog coverage`,
      ).toBeGreaterThanOrEqual(3);
    }
  });
});
