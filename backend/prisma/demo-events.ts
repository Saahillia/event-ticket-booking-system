import { Category, type Prisma, type PrismaClient } from '@prisma/client';

/**
 * Demonstration event facts sourced from event organizers/governing bodies.
 * Prices and ticket counts are deliberately synthetic and never represent
 * official ticket availability. Source links and labels live in the frontend.
 *
 * When an organizer has published dates but no start time, midnight IST is
 * used as a date boundary. The UI displays the sourced date/range only.
 */
export const DEMO_EVENTS: Prisma.EventCreateManyInput[] = [
  {
    eventCode: 'DEMO-TMM-27',
    name: 'Tata Mumbai Marathon 2027',
    venue: 'Mumbai, Maharashtra · race route to be confirmed',
    category: Category.SPORTS,
    startsAt: new Date('2027-01-16T18:30:00.000Z'),
    ticketPrice: '249.00',
    availableTickets: 50,
  },
  {
    eventCode: 'DEMO-JLF-27',
    name: 'Jaipur Literature Festival 2027',
    venue: 'Hotel Clarks Amer, Jaipur',
    category: Category.OTHER,
    startsAt: new Date('2027-01-13T18:30:00.000Z'),
    ticketPrice: '349.00',
    availableTickets: 50,
  },
  {
    eventCode: 'DEMO-LOLLA-27',
    name: 'Lollapalooza India 2027',
    venue: 'Mahalaxmi Race Course, Mumbai',
    category: Category.CONCERT,
    startsAt: new Date('2027-01-22T18:30:00.000Z'),
    ticketPrice: '999.00',
    availableTickets: 50,
  },
  {
    eventCode: 'DEMO-FOO-INDIA-27',
    name: 'Foo Fighters India Tour 2027',
    venue: 'Bengaluru LIVE, Bengaluru · Mahalaxmi Race Course, Mumbai',
    category: Category.CONCERT,
    startsAt: new Date('2027-01-28T18:30:00.000Z'),
    ticketPrice: '1299.00',
    availableTickets: 50,
  },
  {
    eventCode: 'DEMO-NDWF-27',
    name: 'New Delhi World Book Fair 2027',
    venue: 'Bharat Mandapam, New Delhi',
    category: Category.OTHER,
    startsAt: new Date('2027-01-15T18:30:00.000Z'),
    ticketPrice: '99.00',
    availableTickets: 50,
  },
  {
    eventCode: 'DEMO-IAF-27',
    name: 'India Art Fair 2027',
    venue: 'NSIC Exhibition Grounds, Okhla, New Delhi',
    category: Category.OTHER,
    startsAt: new Date('2027-02-03T18:30:00.000Z'),
    ticketPrice: '199.00',
    availableTickets: 50,
  },
  {
    eventCode: 'DEMO-WEVERSE-27',
    name: 'Weverse Con Festival India 2027',
    venue: 'Outdoor Expo Site, Yashobhoomi, New Delhi',
    category: Category.CONCERT,
    startsAt: new Date('2027-03-26T18:30:00.000Z'),
    ticketPrice: '899.00',
    availableTickets: 50,
  },
  {
    eventCode: 'DEMO-HIO-27',
    name: 'Hero Indian Open 2027',
    venue: 'DLF Golf & Country Club, Gurugram',
    category: Category.SPORTS,
    startsAt: new Date('2027-03-17T18:30:00.000Z'),
    ticketPrice: '499.00',
    availableTickets: 50,
  },
  {
    eventCode: 'DEMO-NDM-27',
    name: 'Cognizant New Delhi Marathon 2027',
    venue: 'Jawaharlal Nehru Stadium, New Delhi',
    category: Category.SPORTS,
    startsAt: new Date('2027-02-27T18:30:00.000Z'),
    ticketPrice: '299.00',
    availableTickets: 50,
  },
  {
    eventCode: 'DEMO-GITEX-AI-27',
    name: 'GITEX AI INDIA 2027',
    venue: 'BIEC, Bengaluru',
    category: Category.CONFERENCE,
    startsAt: new Date('2027-06-01T18:30:00.000Z'),
    ticketPrice: '499.00',
    availableTickets: 50,
  },
  {
    eventCode: 'DEMO-BIOASIA-27',
    name: 'BioAsia 2027',
    venue: 'Hyderabad, Telangana · venue to be announced',
    category: Category.CONFERENCE,
    startsAt: new Date('2027-02-14T18:30:00.000Z'),
    ticketPrice: '399.00',
    availableTickets: 50,
  },
  {
    eventCode: 'DEMO-INDIASOFT-27',
    name: 'INDIASOFT 2027',
    venue: 'Bharat Mandapam, New Delhi',
    category: Category.CONFERENCE,
    startsAt: new Date('2027-03-22T18:30:00.000Z'),
    ticketPrice: '199.00',
    availableTickets: 50,
  },
  {
    eventCode: 'DEMO-ILLUSIONS-27',
    name: 'Illusions of Grandeur · Rohan Dias',
    venue: 'Khar Comedy Club, Mumbai',
    category: Category.THEATRE,
    startsAt: new Date('2027-01-07T18:30:00.000Z'),
    ticketPrice: '249.00',
    availableTickets: 50,
  },
  {
    eventCode: 'DEMO-NATION-KNOW-27',
    name: 'The Nation Wants To Know · Anuvab Pal',
    venue: 'Experimental Theatre, NCPA, Mumbai',
    category: Category.THEATRE,
    startsAt: new Date('2027-01-14T18:30:00.000Z'),
    ticketPrice: '299.00',
    availableTickets: 50,
  },
  {
    eventCode: 'DEMO-TGC-INDIA-27',
    name: 'The Grade Cricketer · India Tour 2027',
    venue: 'Bal Gandharva Rang Mandir, Mumbai',
    category: Category.THEATRE,
    startsAt: new Date('2027-01-23T18:30:00.000Z'),
    ticketPrice: '349.00',
    availableTickets: 50,
  },
];

export async function seedDemoEvents(
  prisma: Pick<PrismaClient, 'event'>,
): Promise<number> {
  const result = await prisma.event.createMany({
    data: DEMO_EVENTS,
    skipDuplicates: true,
  });
  return result.count;
}
