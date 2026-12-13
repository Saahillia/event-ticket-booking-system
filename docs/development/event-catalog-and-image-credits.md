# Event catalog and image credits

**Checked:** 2026-12-12
**Purpose:** Provide concrete, date-checked event listings for the local
assessment demo while keeping source facts separate from sample reservations.

## Upcoming public listings

These entries use source-published dates and locations. Dates can change, so
each card links to the organizer, governing body, government source, or named
ticket information page. Source links are the authority for updates.

| Event                           | Published dates | Location                                  | Category shown     | Fact source                                                                                                                                                   |
| ------------------------------- | --------------- | ----------------------------------------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tata Mumbai Marathon 2027       | 17 Jan 2027     | Mumbai; route/time TBD                    | Running · sport    | [Official marathon FAQs](https://tatamumbaimarathon.procam.in/race-categories/marathon/faqs)                                                                  |
| Jaipur Literature Festival 2027 | 14–18 Jan 2027  | Hotel Clarks Amer, Jaipur                 | Books · culture    | [Festival 2027 information](https://twagateway.com/jlf2027/)                                                                                                  |
| Lollapalooza India 2027         | 23–24 Jan 2027  | Mahalaxmi Race Course, Mumbai             | Live music         | [Official festival site](https://www.lollaindia.com/)                                                                                                         |
| New Delhi World Book Fair 2027  | 16–24 Jan 2027  | Bharat Mandapam, New Delhi                | Books · publishing | [National Book Trust](https://www.nbtindia.gov.in/ndwbf2027/index.html)                                                                                       |
| India Art Fair 2027             | 4–7 Feb 2027    | NSIC Exhibition Grounds, Okhla, New Delhi | Art · design       | [Official fair calendar](https://indiaartfair.in/events-2026)                                                                                                 |
| Weverse Con Festival India 2027 | 27–28 Mar 2027  | Outdoor Expo Site, Yashobhoomi, New Delhi | K-pop · live music | [BookMyShow event support](https://support.bookmyshow.com/support/solutions/folders/4000042209/page/1)                                                        |
| Hero Indian Open 2027           | 18–21 Mar 2027  | DLF Golf & Country Club, Gurugram         | Golf · sport       | [DP World Tour announcement](https://www.europeantour.com/dpworld-tour/news/articles/detail/hero-indian-open-dates-announced-on-2027-dp-world-tour-schedule/) |

The public event schema has only one `startsAt` field. For a source that
publishes a date range but no start time, the seed stores the first date at
midnight IST as a date boundary. The card shows the source-published date/range
and tells visitors to check the event source for session times; it does not
present midnight as an organizer-published time.

The seed's INR prices and available ticket counts are synthetic values used to
exercise the existing booking transaction. They are labeled as demo
reservations on the discovery page and are not official prices, tickets,
registration places, or organizer inventory. Bookings decrement the local demo
inventory using the same transactional API as ordinary listings. The explicit
`pnpm --dir backend seed:demo-events` command is guarded to loopback
`event_booking` or `event_booking_test`, uses stable codes, skips existing
codes, and never deletes or overwrites organizer-created rows. It is not run
automatically during startup or deployment.

## Past-event photographs

Both local assets are shown as historical editorial photos, never as proof that
this platform hosted an event. The photographer and original file/license
pages are linked beside each image.

| Event/photo                                                | Photographer       | License                                                         | Source                                                                                                                     |
| ---------------------------------------------------------- | ------------------ | --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Jaipur Literature Festival 2026; image of festival speaker | Vikas Tanwar       | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | [Wikimedia Commons file](https://commons.wikimedia.org/wiki/File:Priyambada_Jayakumar_Jaipur_Literature_Festival_2026.jpg) |
| Tata Mumbai Marathon 2024; runners in Prabhadevi           | Rudolph A. Furtado | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)       | [Wikimedia Commons file](https://commons.wikimedia.org/wiki/File:Amateur_Runners_in_Tata_Mumbai_Marathon_2024.jpg)         |

The JPEG copies in `frontend/public/images/past-events/` are resized local
copies. No image subject is presented as endorsing the service. Gallery cards
are not bookable and the captions use publicly documented event facts.

## Design and safety decision

We use a local curated catalog and explicit local seed rather than inventing
events, scraping ticket prices, or connecting an unreviewed commercial API.
This keeps the current REST and database contracts intact and gives the
attendee flow actual PostgreSQL rows to reserve against. The trade-off is that
owners must refresh dates and source links manually; demo inventory does not
sync with organizers and must never be described as live public ticket supply.

The past gallery uses permissively licensed event photos with visible
attribution instead of copyrighted event posters or hotlinked social media.
The images are checked into the frontend so the Content Security Policy does
not need a third-party image host and the page has no external tracking
request. A local source page can still change or remove an asset; the license
and attribution records here are the evidence to review if an asset changes.
