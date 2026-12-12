import { Category } from '@prisma/client';
import { DEMO_EVENTS } from './demo-events.js';

describe('demonstration event catalog', () => {
  it('has at least three distinct upcoming listings in every supported category', () => {
    expect(DEMO_EVENTS).toHaveLength(15);
    for (const category of Object.values(Category)) {
      const listings = DEMO_EVENTS.filter(
        (event) => event.category === category,
      );
      expect(listings.length, `${category} listing count`).toBeGreaterThanOrEqual(
        3,
      );
      expect(
        new Set(listings.map((event) => event.eventCode)).size,
        `${category} unique event codes`,
      ).toBe(listings.length);
    }
    expect(
      DEMO_EVENTS.filter((event) => event.eventCode.length > 20).map(
        (event) => event.eventCode,
      ),
    ).toEqual([]);
  });
});
