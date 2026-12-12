import { Link } from 'react-router'
import { useSession } from './auth/session-context'

export default function AppNavigation() {
  const { session, endSession } = useSession()

  return (
    <header className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-950/10 bg-white/80 px-4 py-3 shadow-sm backdrop-blur sm:px-6">
      <Link
        aria-label="Event Booking Platform home"
        className="flex items-center gap-3"
        to="/"
      >
        <span className="grid h-11 w-11 place-items-center rounded-2xl bg-emerald-950 text-lg font-black text-amber-100 shadow-md shadow-emerald-950/15">
          E
        </span>
        <span className="text-base font-semibold tracking-tight sm:text-lg">
          Event Booking Platform
        </span>
      </Link>
      <nav
        aria-label="Main navigation"
        className="flex flex-wrap items-center gap-1.5 text-sm font-semibold sm:gap-2"
      >
        <Link
          className="rounded-full px-3 py-2 text-emerald-950 hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-emerald-800"
          to="/events"
        >
          Events
        </Link>
        {session?.user.role !== 'ADMIN' && (
          <Link
            className="rounded-full px-3 py-2 text-emerald-950 hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-emerald-800"
            to="/admin/events"
          >
            Admin portal
          </Link>
        )}
        {session ? (
          <>
            {session.user.role === 'ADMIN' && (
              <Link
                className="rounded-full bg-emerald-950 px-4 py-2 text-white shadow-sm hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
                to="/admin/events"
              >
                Manage events
              </Link>
            )}
            {session.user.role === 'ATTENDEE' && (
              <Link
                className="rounded-full px-3 py-2 text-emerald-950 hover:bg-white/70 focus-visible:outline-2 focus-visible:outline-emerald-800"
                to="/my-bookings"
              >
                My bookings
              </Link>
            )}
            <span
              className="max-w-48 truncate px-2 text-stone-600"
              title={session.user.email}
            >
              {session.user.email}
            </span>
            <button
              className="rounded-full border border-emerald-950/20 bg-white/70 px-4 py-2 text-emerald-950 hover:bg-white focus-visible:outline-2 focus-visible:outline-emerald-800"
              onClick={endSession}
              type="button"
            >
              Sign out
            </button>
          </>
        ) : (
          <>
            <Link
              className="rounded-full px-4 py-2 text-emerald-950 hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-emerald-800"
              to="/login"
            >
              Sign in
            </Link>
            <Link
              className="rounded-full bg-amber-300 px-4 py-2.5 font-bold text-emerald-950 shadow-md shadow-emerald-950/10 transition hover:-translate-y-0.5 hover:bg-amber-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
              to="/register"
            >
              Create account
            </Link>
          </>
        )}
      </nav>
    </header>
  )
}
