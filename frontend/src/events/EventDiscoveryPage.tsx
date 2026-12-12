import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router";
import {
  EVENT_CATEGORIES,
  fetchEvents,
  type EventCategory,
  type EventPage,
  type EventSearchCriteria,
  type EventSummary,
} from "./events.api";
import { toDateRangeQuery } from "./date-range";
import { formatTicketPrice } from "./event-formatting";
import AppNavigation from "../AppNavigation";
import { useSession } from "../auth/session-context";
import BookTicketsForm from "../bookings/BookTicketsForm";
import { formatIndiaDateTime } from "../india-time";
import AppFooter from "../AppFooter";
import { CURATED_EVENT_DETAILS, isDemoEvent } from "./curated-events";
import PastEventsShowcase from "./PastEventsShowcase";

const PAGE_SIZE = 20;
const PRICE_PATTERN = /^(?:0|[1-9]\d{0,7})(?:\.\d{1,2})?$/;
interface EventFilters {
  name: string;
  venue: string;
  category: EventCategory | "";
  startDate: string;
  endDate: string;
  minPrice: string;
  maxPrice: string;
}

const EMPTY_FILTERS: EventFilters = {
  name: "",
  venue: "",
  category: "",
  startDate: "",
  endDate: "",
  minPrice: "",
  maxPrice: "",
};

const QUICK_CATEGORIES: ReadonlyArray<{
  value: EventCategory | "";
  label: string;
}> = [
  { value: "", label: "All events" },
  { value: "CONCERT", label: "Music & concerts" },
  { value: "CONFERENCE", label: "Tech & conferences" },
  { value: "SPORTS", label: "Sports" },
  { value: "THEATRE", label: "Theatre & comedy" },
  { value: "OTHER", label: "Culture & more" },
];

export default function EventDiscoveryPage() {
  const { session, endSession } = useSession();
  const [filters, setFilters] = useState<EventFilters>(EMPTY_FILTERS);
  const [query, setQuery] = useState<EventSearchCriteria>({
    page: 1,
    limit: PAGE_SIZE,
  });
  const [eventsPage, setEventsPage] = useState<EventPage>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();
  const [formError, setFormError] = useState<string>();
  const [retryCount, setRetryCount] = useState(0);
  const [filtersOpen, setFiltersOpen] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    fetchEvents(query, controller.signal)
      .then((response) => {
        if (active) {
          setEventsPage(response);
        }
      })
      .catch((requestError: unknown) => {
        if (!active || isAbortError(requestError)) {
          return;
        }
        setError(
          requestError instanceof Error
            ? requestError.message
            : "Unable to load events. Please try again.",
        );
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [query, retryCount]);

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(undefined);
    setFormError(undefined);

    if (
      filters.startDate &&
      filters.endDate &&
      filters.startDate > filters.endDate
    ) {
      setFormError("Start date must not be after end date.");
      return;
    }

    if (
      (filters.minPrice && !PRICE_PATTERN.test(filters.minPrice)) ||
      (filters.maxPrice && !PRICE_PATTERN.test(filters.maxPrice))
    ) {
      setFormError("Enter prices using up to two decimal places.");
      return;
    }

    if (
      filters.minPrice &&
      filters.maxPrice &&
      Number(filters.minPrice) > Number(filters.maxPrice)
    ) {
      setFormError("Minimum price must not exceed maximum price.");
      return;
    }

    try {
      const dateRange = toDateRangeQuery(filters.startDate, filters.endDate);
      setLoading(true);
      setQuery({
        page: 1,
        limit: PAGE_SIZE,
        name: filters.name.trim() || undefined,
        venue: filters.venue.trim() || undefined,
        category: filters.category || undefined,
        ...dateRange,
        minPrice: filters.minPrice || undefined,
        maxPrice: filters.maxPrice || undefined,
      });
    } catch (validationError) {
      setFormError(
        validationError instanceof Error
          ? validationError.message
          : "Enter a valid calendar date.",
      );
    }
  }

  function clearFilters() {
    setFilters(EMPTY_FILTERS);
    setError(undefined);
    setFormError(undefined);
    setLoading(true);
    setQuery({ page: 1, limit: PAGE_SIZE });
  }

  function selectCategory(category: EventCategory | "") {
    setFilters((current) => ({ ...current, category }));
    setError(undefined);
    setLoading(true);
    setQuery((current) => ({
      ...current,
      page: 1,
      category: category || undefined,
    }));
  }

  function changePage(page: number) {
    setError(undefined);
    setLoading(true);
    setQuery((current) => ({ ...current, page }));
  }

  function retryRequest() {
    setError(undefined);
    setLoading(true);
    setRetryCount((count) => count + 1);
  }

  function updateFilter<Key extends keyof EventFilters>(
    key: Key,
    value: EventFilters[Key],
  ) {
    setFilters((current) => ({ ...current, [key]: value }));
  }

  return (
    <main className="min-h-screen bg-[#f7f4ec] text-stone-950">
      <div className="mx-auto max-w-7xl px-5 py-5 sm:px-8 lg:py-8">
        <AppNavigation />

        <section
          aria-labelledby="page-title"
          className="hero-panel discovery-enter relative isolate overflow-hidden rounded-[2rem] px-6 py-9 text-white shadow-2xl shadow-emerald-950/15 sm:px-10 sm:py-12 lg:px-14 lg:py-14"
        >
          <div
            aria-hidden="true"
            className="hero-ambient absolute inset-0 -z-10"
          />
          <div className="grid items-center gap-8 lg:grid-cols-[1.15fr_0.85fr]">
            <div className="relative z-10 max-w-2xl">
              <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-amber-100/25 bg-white/10 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.17em] text-amber-100 backdrop-blur">
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full bg-amber-300"
                />
                Make room for a good story
              </p>
              <h1
                className="max-w-xl text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl"
                id="page-title"
              >
                Find your next{" "}
                <span className="block font-serif font-medium italic text-amber-200">
                  great experience.
                </span>
              </h1>
              <p className="mt-5 max-w-xl text-base leading-7 text-emerald-50/85 sm:text-lg">
                From live music to theatre and sport, discover upcoming events
                that are worth making time for.
              </p>
              <a
                className="mt-8 inline-flex items-center gap-3 rounded-xl bg-amber-200 px-5 py-3 text-sm font-bold text-emerald-950 shadow-lg shadow-black/10 transition hover:-translate-y-0.5 hover:bg-amber-100 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-100"
                href="#events"
              >
                Browse upcoming events
                <span aria-hidden="true">→</span>
              </a>
              {!session && (
              <Link
                className="ml-3 mt-8 inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-5 py-3 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-100"
                to="/login"
              >
                <span aria-hidden="true">✳</span> Admin sign in
              </Link>
              )}
            </div>
            <div
              aria-hidden="true"
              className="hero-art relative mx-auto hidden h-64 w-full max-w-sm items-center justify-center sm:flex lg:h-72"
            >
              <div className="hero-orbit absolute h-56 w-56 rounded-full border border-amber-100/30 lg:h-64 lg:w-64" />
              <div className="hero-ticket relative w-64 -rotate-6 rounded-2xl border border-white/30 bg-white/10 p-5 shadow-2xl shadow-black/20 backdrop-blur-md">
                <div className="mb-8 flex items-center justify-between border-b border-dashed border-white/35 pb-4">
                  <span className="text-xs font-bold uppercase tracking-[0.2em] text-amber-100">
                    Your next plan
                  </span>
                  <span className="text-2xl text-amber-200">✳</span>
                </div>
                <p className="font-serif text-4xl font-semibold leading-none text-white">
                  LIVE
                  <span className="mt-2 block text-3xl italic text-amber-200">
                    moments
                  </span>
                </p>
                <div className="mt-8 flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.18em] text-emerald-50/75">
                  <span>Find it</span>
                  <span>Feel it</span>
                  <span>Remember it</span>
                </div>
              </div>
              <span className="hero-spark absolute right-8 top-8 h-3 w-3 rounded-full bg-amber-200 shadow-[0_0_24px_8px_rgba(253,230,138,0.28)]" />
            </div>
          </div>
          <div className="relative z-10 mt-9 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/15 pt-5 text-xs font-medium tracking-wide text-emerald-50/75 sm:text-sm">
            <span>Concerts</span>
            <span aria-hidden="true" className="text-amber-200">
              ·
            </span>
            <span>Conferences</span>
            <span aria-hidden="true" className="text-amber-200">
              ·
            </span>
            <span>Sport</span>
            <span aria-hidden="true" className="text-amber-200">
              ·
            </span>
            <span>Theatre</span>
            <span aria-hidden="true" className="text-amber-200">
              ·
            </span>
            <span>And more</span>
          </div>
        </section>

        <section
          aria-labelledby="results-title"
          className="scroll-mt-8 pb-12 pt-14"
          id="events"
        >
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-emerald-800">
                The line-up
              </p>
              <h2
                className="text-3xl font-semibold tracking-tight sm:text-4xl"
                id="results-title"
              >
                Explore events
              </h2>
              <p className="mt-2 max-w-xl text-sm leading-6 text-stone-600 sm:text-base">
                Find the right date, place, and price for your next outing.
              </p>
            </div>
            {eventsPage && !loading && !error && (
              <p className="rounded-full border border-emerald-950/10 bg-white/75 px-4 py-2 text-sm font-semibold text-emerald-950 shadow-sm">
                {eventsPage.meta.total}{" "}
                {eventsPage.meta.total === 1 ? "event" : "events"} found
              </p>
            )}
          </div>

          <div
            aria-label="Filter events by category"
            className="mb-5 flex gap-2 overflow-x-auto pb-2 sm:flex-wrap"
            role="group"
          >
            {QUICK_CATEGORIES.map(({ value, label }) => (
              <button
                aria-pressed={filters.category === value}
                className={`shrink-0 rounded-full border px-4 py-2.5 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 ${
                  filters.category === value
                    ? "border-emerald-950 bg-emerald-950 text-white shadow-md shadow-emerald-950/15"
                    : "border-emerald-950/10 bg-white/80 text-emerald-950 hover:border-emerald-900/30 hover:bg-white"
                }`}
                key={value || "all"}
                onClick={() => selectCategory(value)}
                type="button"
              >
                {label}
              </button>
            ))}
          </div>

          {filters.category === "OTHER" && (
            <section
              aria-labelledby="other-category-title"
              className="mb-6 rounded-2xl border border-amber-900/10 bg-amber-50/80 p-5 sm:p-6"
              role="region"
            >
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-900">
                Outside the usual categories
              </p>
              <h3 className="mt-1 text-xl font-semibold text-stone-950" id="other-category-title">
                About culture and other events
              </h3>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-stone-700">
                “Other” includes experiences that do not fit music, conferences,
                sports, or theatre—such as literature festivals and book fairs,
                art and design events, and cultural or community gatherings.
              </p>
            </section>
          )}

          <button
            aria-controls="event-filters"
            aria-expanded={filtersOpen}
            className="mb-3 inline-flex w-full items-center justify-between gap-4 rounded-2xl border border-emerald-950/10 bg-white/80 px-5 py-4 text-left text-sm font-semibold text-emerald-950 shadow-sm transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 sm:w-auto"
            onClick={() => setFiltersOpen((open) => !open)}
            type="button"
          >
            Filters
            <span
              aria-hidden="true"
              className={`text-lg leading-none transition-transform duration-200 motion-reduce:transition-none ${
                filtersOpen ? "rotate-180" : ""
              }`}
            >
              ↓
            </span>
          </button>

          <form
            aria-labelledby="filters-title"
            className="glass-panel mb-9 rounded-3xl border border-white/80 p-5 shadow-xl shadow-emerald-950/5 sm:p-7"
            hidden={!filtersOpen}
            id="event-filters"
            onSubmit={submitSearch}
          >
            <div className="mb-5">
              <h3
                className="text-lg font-semibold tracking-tight"
                id="filters-title"
              >
                Find the right event
              </h3>
              <p className="mt-1 text-sm text-stone-600">
                Combine any filters to narrow the list.
              </p>
            </div>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              <label className="grid gap-2 text-sm font-semibold text-stone-700">
                Event name
                <input
                  autoComplete="off"
                  className="rounded-xl border border-stone-300/90 bg-white/90 px-3.5 py-3 font-normal outline-none transition placeholder:text-stone-400 focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10"
                  maxLength={100}
                  onChange={(event) => updateFilter("name", event.target.value)}
                  placeholder="e.g. live music"
                  value={filters.name}
                />
              </label>
              <label className="grid gap-2 text-sm font-semibold text-stone-700">
                Venue
                <input
                  autoComplete="off"
                  className="rounded-xl border border-stone-300/90 bg-white/90 px-3.5 py-3 font-normal outline-none transition placeholder:text-stone-400 focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10"
                  maxLength={100}
                  onChange={(event) =>
                    updateFilter("venue", event.target.value)
                  }
                  placeholder="City or venue"
                  value={filters.venue}
                />
              </label>
              <label className="grid gap-2 text-sm font-semibold text-stone-700">
                Category
                <select
                  className="rounded-xl border border-stone-300/90 bg-white/90 px-3.5 py-3 font-normal outline-none transition focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10"
                  onChange={(event) => {
                    const category = event.target.value;
                    updateFilter(
                      "category",
                      isEventCategory(category) ? category : "",
                    );
                  }}
                  value={filters.category}
                >
                  <option value="">All categories</option>
                  {EVENT_CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {formatCategory(category)}
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="grid gap-2 text-sm font-semibold text-stone-700">
                  From date
                  <input
                    className="min-w-0 rounded-xl border border-stone-300/90 bg-white/90 px-3 py-3 font-normal outline-none transition focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10"
                    onChange={(event) =>
                      updateFilter("startDate", event.target.value)
                    }
                    type="date"
                    value={filters.startDate}
                  />
                </label>
                <label className="grid gap-2 text-sm font-semibold text-stone-700">
                  To date
                  <input
                    className="min-w-0 rounded-xl border border-stone-300/90 bg-white/90 px-3 py-3 font-normal outline-none transition focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10"
                    onChange={(event) =>
                      updateFilter("endDate", event.target.value)
                    }
                    type="date"
                    value={filters.endDate}
                  />
                </label>
              </div>
              <label className="grid gap-2 text-sm font-semibold text-stone-700">
                Minimum price
                <input
                  className="rounded-xl border border-stone-300/90 bg-white/90 px-3.5 py-3 font-normal outline-none transition focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10"
                  max="99999999.99"
                  min="0"
                  onChange={(event) =>
                    updateFilter("minPrice", event.target.value)
                  }
                  placeholder="₹ 0"
                  step="0.01"
                  type="number"
                  value={filters.minPrice}
                />
              </label>
              <label className="grid gap-2 text-sm font-semibold text-stone-700">
                Maximum price
                <input
                  className="rounded-xl border border-stone-300/90 bg-white/90 px-3.5 py-3 font-normal outline-none transition focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10"
                  max="99999999.99"
                  min="0"
                  onChange={(event) =>
                    updateFilter("maxPrice", event.target.value)
                  }
                  placeholder="No limit"
                  step="0.01"
                  type="number"
                  value={filters.maxPrice}
                />
              </label>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-stone-200/80 pt-5">
              <button
                className="rounded-xl bg-emerald-950 px-5 py-3 text-sm font-bold text-white shadow-md shadow-emerald-950/15 transition hover:-translate-y-0.5 hover:bg-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
                type="submit"
              >
                Search events
              </button>
              <button
                className="rounded-xl border border-stone-300 bg-white/70 px-5 py-3 text-sm font-semibold text-stone-700 transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-500"
                onClick={clearFilters}
                type="button"
              >
                Clear filters
              </button>
              {formError && (
                <p className="text-sm font-semibold text-red-800" role="alert">
                  {formError}
                </p>
              )}
            </div>
          </form>

          <div aria-busy={loading} className="min-h-48">
            <p className="mb-5 rounded-2xl border border-amber-300/70 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-950">
              <span className="font-bold">Demo reservations:</span> prices and
              seat counts on this assessment site are sample values for trying
              the booking flow. They are not official tickets or organizer
              inventory. Always check the linked event source for current
              details.
            </p>
            {loading && eventsPage && (
              <p className="mb-4 rounded-xl bg-white/80 px-4 py-3 text-center text-sm font-medium text-stone-600" role="status">
                Updating events…
              </p>
            )}
            {loading && !eventsPage && (
              <div className="py-6" role="status">
                <p className="text-center text-sm font-medium text-stone-600">
                  Loading events…
                </p>
                <div
                  aria-hidden="true"
                  className="mt-5 grid gap-5 md:grid-cols-2"
                >
                  {[0, 1].map((item) => (
                    <div
                      className="animate-pulse rounded-3xl border border-stone-200 bg-white/70 p-5 motion-reduce:animate-none"
                      key={item}
                    >
                      <div className="h-24 rounded-2xl bg-stone-200/80" />
                      <div className="mt-5 h-5 w-2/3 rounded bg-stone-200/80" />
                      <div className="mt-3 h-4 w-1/2 rounded bg-stone-100" />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {!loading && error && (
              <div className="rounded-3xl border border-red-200 bg-red-50 p-7 text-center">
                <p className="font-medium text-red-900" role="alert">
                  {error}
                </p>
                <button
                  className="mt-4 rounded-xl border border-red-300 bg-white px-4 py-2.5 text-sm font-semibold text-red-900 transition hover:bg-red-100"
                  onClick={retryRequest}
                  type="button"
                >
                  Retry
                </button>
              </div>
            )}

            {!loading && !error && eventsPage?.data.length === 0 && (
              <div className="rounded-3xl border border-stone-200 bg-white/75 px-6 py-14 text-center shadow-sm">
                <span
                  aria-hidden="true"
                  className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-amber-100 text-xl text-emerald-950"
                >
                  ✳
                </span>
                <p className="text-lg font-semibold text-stone-900">
                  No upcoming events found.
                </p>
                <p className="mt-2 text-sm text-stone-600">
                  Try changing your filters or check back soon.
                </p>
              </div>
            )}

            {eventsPage && eventsPage.data.length > 0 && (
              <>
                <div className="grid gap-5 md:grid-cols-2">
                  {eventsPage.data.map((event, index) => (
                    <EventCard
                      event={event}
                      index={index}
                      key={event.id}
                      accessToken={
                        session?.user.role === "ATTENDEE"
                          ? session.accessToken
                          : undefined
                      }
                      isAnonymous={!session}
                      onBooked={retryRequest}
                      onUnauthorized={endSession}
                    />
                  ))}
                </div>
                {eventsPage.meta.totalPages > 1 && (
                  <nav
                    aria-label="Event result pages"
                    className="mt-8 flex flex-wrap items-center justify-center gap-4 rounded-2xl border border-stone-200 bg-white/70 p-4"
                  >
                    <button
                      className="rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold transition hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-50"
                      disabled={eventsPage.meta.page <= 1}
                      onClick={() => changePage(eventsPage.meta.page - 1)}
                      type="button"
                    >
                      Previous page
                    </button>
                    <span className="text-sm text-stone-600">
                      Page {eventsPage.meta.page} of{" "}
                      {eventsPage.meta.totalPages}
                    </span>
                    <button
                      className="rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold transition hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-50"
                      disabled={
                        eventsPage.meta.page >= eventsPage.meta.totalPages
                      }
                      onClick={() => changePage(eventsPage.meta.page + 1)}
                      type="button"
                    >
                      Next page
                    </button>
                  </nav>
                )}
              </>
            )}
          </div>
        </section>

        <PastEventsShowcase />
        <AppFooter />
      </div>
    </main>
  );
}

function EventCard({
  event,
  index,
  accessToken,
  isAnonymous,
  onBooked,
  onUnauthorized,
}: {
  event: EventSummary;
  index: number;
  accessToken?: string;
  isAnonymous: boolean;
  onBooked: () => void;
  onUnauthorized: () => void;
}) {
  const details = CURATED_EVENT_DETAILS[event.eventCode];
  const demoEvent = isDemoEvent(event.eventCode);

  return (
    <article
      className="event-card overflow-hidden rounded-3xl border border-stone-200/80 bg-white shadow-sm"
      style={{ animationDelay: `${Math.min(index, 4) * 70}ms` }}
    >
      <div
        aria-hidden="true"
        className={`event-art event-art--${event.category.toLowerCase()} relative flex h-32 items-end overflow-hidden px-5 pb-4`}
      >
        <span className="event-art-orbit absolute -right-5 -top-16 h-48 w-48 rounded-full border border-white/55" />
        <span className="event-art-orbit absolute right-8 -top-8 h-28 w-28 rounded-full border border-white/45" />
        <span className="relative rounded-full border border-white/70 bg-white/90 px-3 py-1 text-xs font-bold uppercase tracking-[0.16em] text-emerald-950">
          {details?.categoryLabel ?? formatCategory(event.category)}
        </span>
      </div>
      <div className="flex min-h-56 flex-col justify-between p-5 sm:p-6">
        <div>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <time
              className="text-sm font-semibold text-emerald-900"
              dateTime={event.startsAt}
              title={
                details
                  ? "Date shown in India Standard Time; check the event source for session times."
                  : undefined
              }
            >
              {details?.dateLabel ?? formatIndiaDateTime(event.startsAt)}
            </time>
          </div>
          <h3 className="text-xl font-semibold tracking-tight text-stone-950 sm:text-2xl">
            {event.name}
          </h3>
          <p className="mt-2 text-sm text-stone-600">{event.venue}</p>
          {details && (
            <>
              <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-stone-500">
                {details.city} · date shown in IST
              </p>
              <p className="mt-3 max-w-xl text-sm leading-6 text-stone-600">
                {details.summary}
              </p>
              <a
                aria-label="Official event details"
                className="mt-3 inline-flex text-sm font-semibold text-emerald-900 underline decoration-emerald-900/30 underline-offset-4 hover:decoration-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
                href={details.sourceUrl}
                rel="noreferrer"
                target="_blank"
              >
                {details.sourceLabel} · event details ↗
              </a>
            </>
          )}
        </div>
        <div className="mt-6 flex flex-wrap items-end justify-between gap-3 border-t border-stone-200/80 pt-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-stone-500">
              {demoEvent ? "Demo reservation price" : "Ticket price"}
            </p>
            <p className="mt-1 text-xl font-bold text-emerald-950">
              {formatTicketPrice(event.ticketPrice)}
            </p>
          </div>
          <p
            className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
              event.availableTickets === 0
                ? "bg-stone-100 text-stone-600"
                : "bg-emerald-50 text-emerald-900"
            }`}
          >
            {event.availableTickets === 0
              ? "Sold out"
              : demoEvent
                ? `${event.availableTickets} demo seats available`
                : `${event.availableTickets} ${
                    event.availableTickets === 1 ? "ticket" : "tickets"
                  } available`}
          </p>
        </div>
        {demoEvent && (
          <p className="mt-3 text-xs leading-5 text-stone-500">
            Sample price and inventory only · not official tickets or organizer
            inventory.
          </p>
        )}
        {accessToken ? (
          <div className="mt-5">
            <BookTicketsForm
              accessToken={accessToken}
              event={event}
              onBooked={onBooked}
              onUnauthorized={onUnauthorized}
            />
          </div>
        ) : isAnonymous ? (
          <div className="mt-5">
            <a
              className="inline-flex rounded-xl bg-emerald-950 px-4 py-2.5 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
              href="/login"
            >
              Sign in to reserve
            </a>
          </div>
        ) : null}
      </div>
    </article>
  );
}

function formatCategory(category: EventCategory): string {
  return category.charAt(0) + category.slice(1).toLowerCase();
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

function isEventCategory(value: string): value is EventCategory {
  return EVENT_CATEGORIES.some((category) => category === value);
}
