# Assessment requirements and submission traceability

This document summarizes the supplied Incubyte Event Ticket Booking System
assessment in project-owned wording. It is the durable reference for the
assessment scope; the original PDF is a local assessment input and is not
required to understand this file.

## Product objective

The phase-by-phase delivery board is in the
[end-to-end implementation plan](../development/implementation-plan.md). That
board maps work items to this assessment baseline; it does not replace or
change the requirements summarized below.

Build and test a full-stack event ticket booking system with a REST API,
persistent database, authenticated attendees and administrators, and a React
single-page application. The system must maintain correct ticket inventory
while multiple bookings and cancellations occur.

## Backend API requirements

All paths below are under `/api`.

| Method | Path | Required behavior and access |
|---|---|---|
| `POST` | `/auth/register` | Register a user; public registration must not grant an admin role. |
| `POST` | `/auth/login` | Authenticate a user and return the selected token-based authentication response. |
| `POST` | `/events` | Create an event; admin only. |
| `GET` | `/events` | List upcoming events. |
| `GET` | `/events/search` | Search/filter by name, venue, category, date range, or price range. |
| `PUT` | `/events/:id` | Update event details; admin only. |
| `DELETE` | `/events/:id` | Remove an event; admin only, while preserving booking history. |
| `POST` | `/events/:id/book` | Book a positive whole-number ticket count for the authenticated attendee. |
| `POST` | `/events/:id/add-seats` | Increase event inventory; admin only. |
| `GET` | `/bookings/me` | Return only the authenticated user's bookings. |
| `POST` | `/bookings/:id/cancel` | Cancel an eligible booking only when requested by its owner. |

Every event needs a unique identifier and event code, name, venue, category,
date/time, ticket price, and available-ticket inventory. Event codes must be
unique even when an event is updated.

### Access-control ambiguity — resolved by ADR-002

The assessment groups the event routes under a “Protected” heading, but does
not separately spell out access for event listing/search. ADR-002 resolves
this ambiguity: `GET /api/events` and `GET /api/events/search` are public;
mutating event routes require authentication and the administrator role.
Booking and personal-booking routes remain authenticated. This decision does
not authorize access to private user or booking data.

## Business rules and acceptance checks

- Reject duplicate event codes with a clear conflict response.
- A ticket count must be an integer of at least one and no greater than
  available inventory. Invalid or rejected requests must leave inventory
  unchanged.
- An event that has already started cannot be booked.
- A successful booking records its user, event, ticket count, booking
  timestamp, status, unit price at booking, and total based on that price
  snapshot.
- Booking and inventory decrement are atomic; simultaneous requests must not
  oversell inventory or produce a booking without its corresponding inventory
  update.
- Only the booking owner can cancel, and only before the event starts.
  Cancellation is a one-time state transition that restores inventory exactly
  once.
- Users can view only their own bookings. Every administrator capability has
  a server-enforced role check.
- Event deletion must not orphan historical bookings; decide and document
  whether deletion is implemented as archival/unlisting.
- Represent money with fixed-precision decimal arithmetic, not binary
  floating-point.

See [product scope](product-scope.md) for user stories, broader acceptance
criteria, explicit exclusions, and additional open product decisions.

## Frontend requirements

Use HTML5, CSS3, Tailwind CSS, and React to deliver a responsive, usable SPA
with:

- Registration and login forms.
- A home/dashboard view of upcoming events and event search/filtering.
- A booking action that accepts ticket count and is unavailable for sold-out
  or already-started events.
- A "My Bookings" view and cancellation action only when cancellation is
  allowed.
- Admin forms for event creation, update, deletion, and inventory additions.
- Clear validation and failure feedback; do not rely on frontend checks for
  authorization or business-rule enforcement.

## Engineering and quality requirements

- Use test-first TDD and demonstrate a meaningful Red-Green-Refactor process,
  particularly for backend behavior. For each behavior slice, preserve
  evidence that a focused test first failed on the expected behavior, then
  passed after implementation, and remained passing after refactoring. Setup
  failures do not count as Red. A later green suite or a written plan alone
  does not prove the sequence.
- Make the test-first sequence inspectable in genuine commit history: when
  commits are authorized, keep the test-only Red and implementation Green steps
  as separate descriptive commits on the same phase branch, followed by a
  refactor commit when meaningful. Push only after the branch is green and
  verified. Never rewrite or fabricate history to imply TDD that did not occur.
- Choose meaningful unit, HTTP, PostgreSQL integration, and UI tests at the
  boundary that proves each claim. Database transaction, constraint, and
  concurrency claims require PostgreSQL-backed tests. Report coverage only
  when a coverage command actually ran; test counts are not coverage.
- Keep code readable, cohesive, maintainable, and documented; apply SOLID and
  other design practices where they improve the design.
- Use clear names, useful comments where they explain non-obvious decisions,
  cohesive responsibilities, and practical abstractions. Do not add layers
  solely to claim SOLID compliance.
- Use Git with frequent, descriptive commits to narrate real progress.
- For every AI-assisted commit, add the AI tool as co-author. The PDF's format
  is two blank lines followed by a trailer such as
  `Co-authored-by: AI Tool Name <AI@users.noreply.github.com>`. Use the actual
  tool identity/address required by the repository or assessment workflow;
  never invent tool usage or history. No commit is made automatically by this
  requirement.
- Run meaningful unit, integration, and end-to-end tests. Verify inventory
  concurrency against PostgreSQL rather than relying only on mocks.
- Maintain accurate local setup and test instructions.
- The security measures in the [security baseline](../security/security-baseline.md)
  are project quality requirements in addition to the assessment's functional
  checklist.

## Non-functional requirements

The assessment gives qualitative design expectations rather than numeric
service-level targets. These project requirements make those expectations
explicit; performance and availability thresholds must be set from deployment
needs instead of invented here.

- **Security and privacy:** protect credentials, accounts, booking ownership,
  and inventory; validate untrusted input; minimize retained personal data;
  enforce TLS and managed secrets in deployed environments.
- **Correctness and consistency:** preserve booking, cancellation, ownership,
  price-snapshot, and non-overselling invariants under concurrent requests.
- **Usability and accessibility:** provide responsive layouts, clear feedback,
  keyboard-accessible controls, and meaningful labels and error states.
- **Maintainability:** keep frontend and backend independently understandable,
  use cohesive modules and explicit API contracts, and explain material
  design trade-offs in ADRs/LLDs.
- **Testability:** maintain focused unit and API tests, PostgreSQL-backed
  transaction/invariant tests, and end-to-end coverage for key user journeys.
- **Reliability and operability:** report health accurately, separate
  liveness from dependency readiness, log safely, apply migrations in a
  controlled step, and establish backups/restore procedures before production.
- **Performance and scalability:** paginate/bound collection queries and
  expensive operations; measure realistic usage before setting numeric
  latency, throughput, or capacity targets.

## Submission deliverables

- A public repository link or a verified Git bundle; verify a created bundle
  before submission.
- A comprehensive README with project description, frontend/backend local
  setup instructions, final-application screenshots, and a section titled
  **"My AI Usage"** describing actual tools, actual uses, and an honest
  reflection.
- A truthful test report showing the results of the suite.
- Complete AI chat histories in a root `prompts/` directory, kept in each
  tool's original export format. Include every session used on the assessment;
  do not summarize or convert history. Redact credentials, personal
  information, and local paths when needed. If a tool cannot export history,
  preserve the complete conversation and identify the tool.
- Optional: a deployed application link.

## Repository provenance and submission integrity

- Start a fresh repository for this kata. Its first commit must be dated after
  receipt of the assessment; do not reuse an earlier assessment repository.
- Preserve genuine commit history and verify the first-commit date against the
  actual assessment receipt before submission. The current repository audit
  does not establish provenance or receipt date.
- A Git bundle must be created from committed work and pass `git bundle verify`
  before upload. Do not claim a link, bundle, screenshot, or test report exists
  until it has been produced and verified.
- Keep all AI session exports in the tool's original format under root
  `prompts/`; do not summarize, edit, convert, or reconstruct missing history.
  Redact only the categories allowed by the assessment (credentials, personal
  information, and local file paths).
- The README's **My AI Usage** section must accurately identify the tools used,
  the work they supported, and the learner's own reflection. Keep it honest
  about review, understanding, and limitations; do not pre-fill a future
  reflection as though it were the learner's completed account.
- Keep the README section titled exactly **My AI Usage** and complete it from
  the learner's actual use before submission. Be prepared to explain that use
  and the implementation in an interview; never script a personal reflection
  or understanding the learner has not supplied.

Assessment integrity is mandatory: create a fresh repository for this kata,
with its first commit dated after receipt of the assessment; do not reuse an
earlier assessment repository or submit copied work. Be ready to explain the
implementation and AI use in an interview.

## Explicitly out of scope unless approved later

Payment capture/refunds, assigned seat maps, waitlists, email/SMS delivery,
third-party event imports, multi-tenant organizers, advanced analytics, and
production hosting are not required for the initial release. Any addition
needs a documented product reason, security implications, and updated
acceptance criteria.
