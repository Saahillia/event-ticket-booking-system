import { useCallback, useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router'
import AppNavigation from '../AppNavigation'
import { useSession } from '../auth/session-context'
import { formatTicketPrice } from '../events/event-formatting'
import { formatIndiaDateTime } from '../india-time'
import AppFooter from '../AppFooter'
import {
  cancelMyBooking,
  fetchMyBookings,
  type BookingHistoryItem,
  type BookingHistoryPage,
} from './booking-history.api'

const MAX_TIMEOUT_MS = 2_147_483_647

export default function MyBookingsPage() {
  const { session, endSession } = useSession()
  const [bookings, setBookings] = useState<BookingHistoryPage>()
  const [bookingsForKey, setBookingsForKey] = useState<string>()
  const [error, setError] = useState<string>()
  const [retry, setRetry] = useState(0)
  const [cancellingId, setCancellingId] = useState<string>()
  const [page, setPage] = useState(1)
  const [now, setNow] = useState<number>()
  const bookingsKey = `${session?.user.id ?? ''}:${page}`
  const visibleBookings = bookingsForKey === bookingsKey ? bookings : undefined
  const loading = !error && !visibleBookings

  const loadBookings = useCallback(
    async (signal?: AbortSignal) => {
      if (!session || session.user.role !== 'ATTENDEE') return
      try {
        const result = await fetchMyBookings(session.accessToken, page, 20, signal)
        if (!signal?.aborted) {
          setBookings(result)
          setBookingsForKey(bookingsKey)
          setNow(Date.now())
        }
      } catch (loadError) {
        if (signal?.aborted) return
        if (
          loadError instanceof Error &&
          'statusCode' in loadError &&
          loadError.statusCode === 401
        ) {
          endSession()
          return
        }
        setError(
          loadError instanceof Error
            ? loadError.message
            : 'Unable to load your bookings. Please try again.',
        )
      }
    },
    [session, endSession, page, bookingsKey],
  )

  useEffect(() => {
    const controller = new AbortController()
    // The request updates rendered state after its async response settles.
    // eslint-disable-next-line react/set-state-in-effect
    void loadBookings(controller.signal)
    return () => controller.abort()
  }, [loadBookings, retry])

  useEffect(() => {
    const upcomingStarts = visibleBookings?.data
      .filter((booking) => booking.status === 'CONFIRMED')
      .map((booking) => Date.parse(booking.eventStartsAt))
      .filter((startsAt) => Number.isFinite(startsAt) && startsAt > Date.now())

    if (!upcomingStarts || upcomingStarts.length === 0) return
    const nextStart = Math.min(...upcomingStarts)
    const timeout = window.setTimeout(
      () => setNow(Date.now()),
      Math.min(nextStart - Date.now(), MAX_TIMEOUT_MS),
    )
    return () => window.clearTimeout(timeout)
  }, [visibleBookings, now])

  if (!session) return <Navigate replace to="/login" />
  if (session.user.role !== 'ATTENDEE') return <Navigate replace to="/events" />
  const activeSession = session

  async function cancelBooking(booking: BookingHistoryItem) {
    if (!window.confirm(`Cancel your booking for ${booking.eventName}?`)) return
    setCancellingId(booking.id)
    setError(undefined)
    try {
      await cancelMyBooking(booking.id, activeSession.accessToken)
      await loadBookings()
    } catch (cancelError) {
      if (
        cancelError instanceof Error &&
        'statusCode' in cancelError &&
        cancelError.statusCode === 401
      ) {
        endSession()
        return
      }
      setError(
        cancelError instanceof Error
          ? cancelError.message
          : 'Unable to cancel this booking. Please try again.',
      )
    } finally {
      setCancellingId(undefined)
    }
  }

  return (
    <main className="min-h-screen bg-[#f7f4ec] px-5 py-5 text-stone-950 sm:px-8">
      <div className="mx-auto max-w-7xl">
        <AppNavigation />
        <section aria-labelledby="bookings-title" className="pb-12 pt-8">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-800">
            Your plans
          </p>
          <h1 className="mt-2 text-4xl font-semibold tracking-tight" id="bookings-title">
            My bookings
          </h1>
          <p className="mt-3 max-w-2xl text-stone-600">
            Review your reservations and cancel an eligible booking before its event starts.
          </p>

          {loading && (
            <p className="mt-8 rounded-2xl bg-white p-6" role="status">
              Loading your bookings…
            </p>
          )}
          {error && (
            <div className="mt-8 rounded-2xl border border-red-200 bg-red-50 p-6">
              <p className="text-red-900" role="alert">{error}</p>
              <button
                className="mt-4 rounded-lg border border-red-300 bg-white px-4 py-2 font-semibold text-red-900"
                onClick={() => {
                  setError(undefined)
                  setRetry((count) => count + 1)
                }}
                type="button"
              >
                Retry
              </button>
            </div>
          )}
          {!loading && !error && visibleBookings?.data.length === 0 && (
            <div className="mt-8 rounded-2xl border border-stone-200 bg-white p-8 text-center">
              <p className="text-lg font-semibold">No bookings yet.</p>
            <Link className="mt-4 inline-block font-semibold text-emerald-900 underline" to="/events">
                Browse upcoming events
            </Link>
            </div>
          )}
          {!loading && !error && visibleBookings && visibleBookings.data.length > 0 && (
            <ul className="mt-8 grid gap-4" aria-label="Your bookings">
              {visibleBookings.data.map((booking) => {
                const canCancel =
                  booking.status === 'CONFIRMED' &&
                  now !== undefined &&
                  Date.parse(booking.eventStartsAt) > now
                return (
                  <li className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-7" key={booking.id}>
                    <article aria-labelledby={`booking-${booking.id}`}>
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                          <h2 className="text-xl font-semibold" id={`booking-${booking.id}`}>
                            {booking.eventName}
                          </h2>
                          <p className="mt-1 text-sm text-stone-600">{booking.venue}</p>
                        </div>
                        <span className="rounded-full bg-emerald-50 px-3 py-1 text-sm font-semibold text-emerald-950">
                          {booking.status === 'CONFIRMED' ? 'Confirmed' : 'Cancelled'}
                        </span>
                      </div>
                      <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
                        <BookingDetail label="Booking ID" value={booking.id} />
                        <BookingDetail label="Event date" value={formatIndiaDateTime(booking.eventStartsAt)} />
                        <BookingDetail label="Tickets" value={String(booking.ticketCount)} />
                        <BookingDetail label="Booking total" value={formatTicketPrice(booking.totalPrice)} />
                        <BookingDetail label="Booked on" value={formatIndiaDateTime(booking.bookedAt)} />
                      </dl>
                      {booking.status === 'CANCELLED' && booking.cancelledAt && (
                        <p className="mt-4 text-sm text-stone-600">
                          Cancelled {formatIndiaDateTime(booking.cancelledAt)}
                        </p>
                      )}
                      {canCancel && (
                        <button
                          className="mt-5 rounded-lg border border-red-300 px-4 py-2 font-semibold text-red-800 hover:bg-red-50 disabled:opacity-60"
                          disabled={cancellingId === booking.id}
                          onClick={() => void cancelBooking(booking)}
                          type="button"
                        >
                          {cancellingId === booking.id ? 'Cancelling…' : 'Cancel booking'}
                        </button>
                      )}
                    </article>
                  </li>
                )
              })}
            </ul>
          )}
          {!loading && !error && visibleBookings && visibleBookings.meta.totalPages > 1 && (
            <nav aria-label="Booking history pages" className="mt-6 flex items-center justify-center gap-4">
              <button
                className="rounded-lg border border-stone-300 bg-white px-4 py-2 font-semibold disabled:opacity-50"
                disabled={page <= 1}
                onClick={() => setPage((value) => value - 1)}
                type="button"
              >
                Previous page
              </button>
              <span aria-live="polite">Page {visibleBookings.meta.page} of {visibleBookings.meta.totalPages}</span>
              <button
                className="rounded-lg border border-stone-300 bg-white px-4 py-2 font-semibold disabled:opacity-50"
                disabled={page >= visibleBookings.meta.totalPages}
                onClick={() => setPage((value) => value + 1)}
                type="button"
              >
                Next page
              </button>
            </nav>
          )}
        </section>
      </div>
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <AppFooter />
      </div>
    </main>
  )
}

function BookingDetail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-stone-500">{label}</dt>
      <dd className="mt-1 font-semibold text-stone-900">{value}</dd>
    </div>
  )
}
