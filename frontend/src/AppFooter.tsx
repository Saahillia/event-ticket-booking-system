import { useEffect, useState } from "react";
import { Link } from "react-router";
import { useSession } from "./auth/session-context";

export default function AppFooter() {
  const [now, setNow] = useState(() => new Date());
  const { session } = useSession();

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1_000);

    return () => window.clearInterval(timer);
  }, []);

  return (
    <footer className="mt-16 overflow-hidden rounded-t-[2rem] bg-emerald-950 text-emerald-50">
      <div className="grid gap-10 px-6 py-10 sm:px-10 md:grid-cols-[1.3fr_1fr] md:items-end lg:px-14 lg:py-14">
        <div>
          <Link
            aria-label="Event Booking Platform home"
            className="inline-flex items-center gap-3"
            to="/"
          >
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-amber-200 text-lg font-black text-emerald-950">
              E
            </span>
            <span className="text-lg font-semibold tracking-tight">
              Event Booking Platform
            </span>
          </Link>
          <p className="mt-4 max-w-md text-sm leading-6 text-emerald-100/75">
            Find the room, the sound, and the people that make a day memorable.
          </p>
        </div>

        <nav
          aria-label="Footer navigation"
          className="flex flex-wrap gap-x-6 gap-y-3 text-sm font-semibold"
        >
          <Link
            className="hover:text-amber-200 focus-visible:outline-2 focus-visible:outline-amber-200"
            to="/events"
          >
            Discover events
          </Link>
          <Link
            className="hover:text-amber-200 focus-visible:outline-2 focus-visible:outline-amber-200"
            to="/register"
          >
            Create account
          </Link>
          {!session && (
            <Link
              className="hover:text-amber-200 focus-visible:outline-2 focus-visible:outline-amber-200"
              to="/login"
            >
              Admin sign in
            </Link>
          )}
        </nav>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 px-6 py-4 text-xs text-emerald-100/70 sm:px-10 lg:px-14">
        <div
          aria-label="Current time in India"
          className="flex flex-wrap items-center gap-x-2 gap-y-1"
        >
          <span
            aria-hidden="true"
            className="h-2 w-2 rounded-full bg-emerald-300"
          />
          <span>India Standard Time</span>
          <time
            className="font-semibold tabular-nums text-white"
            dateTime={now.toISOString()}
          >
            {formatIndiaTime(now)}
          </time>
          <span>· Asia/Kolkata · UTC+05:30 · Prices INR</span>
        </div>
        <span>Demo reservations use sample prices and inventory.</span>
      </div>
    </footer>
  );
}

function formatIndiaTime(date: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  }).format(date);
}
