# India time and admin entry

This note explains the P6-03 user interface changes. The app keeps event
instants in UTC at the API/database boundary, while the interface treats event
times and calendar filters as India Standard Time (IST). The admin portal link
helps people find the existing management route; it does not grant a role.

## Why use an explicit time zone?

JavaScript `Date` stores an instant, but browser date inputs and default date
formatting depend on the machine's local zone. A visitor in London could
otherwise see an Indian event on a different date, and an administrator's
`datetime-local` value could save a different instant than intended. The
product requirement is one consistent India-facing calendar, so the frontend
uses `Asia/Kolkata` for display and the corresponding `+05:30` offset for
converting IST wall-clock input to UTC. PostgreSQL continues storing an instant;
the event API contract does not change.

For example, an event entered as `5 Apr 2099, 14:30 IST` maps to
`2099-04-05T09:00:00.000Z`. The formatter later displays that instant as
`5 Apr 2099, 14:30` even if the browser is configured for UTC. The conversion
validates the calendar date before making the instant, so `31 Feb` is rejected
instead of rolling into March.

## Request and data flow

1. The admin types an IST wall-clock value in the event form.
2. The frontend validates the date and converts it to an ISO UTC instant.
3. The existing admin API validates the payload and persists the instant.
4. Event discovery, admin management, and booking history format returned
   instants explicitly with `Asia/Kolkata`.
5. Date-only search filters become UTC bounds for the full IST calendar day.

The `Admin portal` link navigates to `/admin/events`. The route and NestJS role
guard still decide access; public registration remains attendee-only. This
separation matters because hiding a button is never an authorization control.

## Trade-offs and failure cases

One fixed zone makes event entry, discovery, search, and booking history
consistent for this India-focused product. Per-venue time zones would be more
accurate for an international catalog, but need a venue timezone contract and
are outside this slice. The fixed offset is valid for IST, which has no daylight
saving shift. Keep UTC on the API boundary so sorting, persistence, and booking
cutoffs continue comparing instants rather than formatted strings.

Invalid dates must produce a form/filter error. A missing or expired admin
session must continue through the existing protected route behavior. Price
remains an exact INR decimal string; UI formatting does not turn prices into
floating-point arithmetic. Existing admin-create API tests cover the role and
price payload at the HTTP boundary with an in-memory persistence double. They
do not prove PostgreSQL persistence or a live browser journey.

## Verification example

```ts
const utc = indiaDateTimeLocalToUtc('2099-04-05T14:30')
// 2099-04-05T09:00:00.000Z
formatIndiaDateTime(utc)
// 5 Apr 2099, 14:30
```

The frontend tests run under `TZ=UTC` to make accidental browser-local
formatting visible. Date filters also check that midnight-to-end-of-day bounds
cover one IST calendar date, including the `+05:30` offset.

## Interview explanation

“A timestamp is an instant, while `datetime-local` is a wall-clock value with
no zone. I chose an explicit UI zone and convert at the boundary: IST input to
UTC for the existing API, then UTC back to IST for display. This prevents
machine timezone settings from changing the event time without changing the
backend contract. I tested the behavior with the test process forced to UTC and
kept role authorization in the backend.”

## Practice questions

1. **Why should the API store an ISO instant instead of the string shown on the
   card?** Because instants sort and compare consistently across time zones;
   the display string is presentation and has no reliable zone semantics.
2. **What does `datetime-local` leave out?** A timezone or UTC offset. The
   application must define which zone the entered wall time belongs to.
3. **Why is `14:30 IST` equal to `09:00Z`?** IST is five hours and thirty
   minutes ahead of UTC, so subtract `05:30` to get the UTC instant.
4. **Why test with `TZ=UTC`?** It makes reliance on the test machine's local
   zone visible; a formatter that silently uses browser-local time will fail.
5. **Why validate `31 Feb` before conversion?** Date constructors may normalize
   overflowing fields into another month, which would silently accept an
   invalid user value.
6. **Why do date filters need a start and end bound?** A date-only choice means
   the full IST day; UTC bounds let the server compare stored instants while
   including events throughout that day.
7. **Does an Admin portal link make a visitor an admin?** No. It is navigation;
   the backend verifies the signed-in user's role on every protected request.
8. **Why keep price as a decimal string?** Decimal currency values should not
   pass through binary floating-point arithmetic, which can introduce rounding
   errors.
9. **What does a mocked HTTP test prove about event creation?** It can verify
   routing, role behavior, validation, and response shape at that test boundary;
   it does not prove PostgreSQL constraints or persistence.
10. **When would venue-specific time zones be a better choice?** If the product
    supports events in multiple regions, each event should carry an explicit
    IANA timezone so local event time reflects the venue rather than one global
    display policy.
