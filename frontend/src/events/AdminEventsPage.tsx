import { useCallback, useEffect, useState } from 'react'
import { Navigate } from 'react-router'
import AppNavigation from '../AppNavigation'
import { useSession } from '../auth/session-context'
import AddSeatsForm from './AddSeatsForm'
import ArchiveEventControl from './ArchiveEventControl'
import EventForm from './EventForm'
import type { EventFormRecord, EventFormSubmission } from './event.types'
import {
  addManagedEventSeats,
  archiveManagedEvent,
  createManagedEvent,
  EventManagementApiError,
  updateManagedEvent,
} from './event-management.api'
import { EventsApiError, fetchEvents, type EventSummary } from './events.api'
import { formatIndiaDateTime } from '../india-time'
import AppFooter from '../AppFooter'

type EditorState = 'create' | { event: EventSummary } | null

export default function AdminEventsPage() {
  const { session, endSession } = useSession()
  const [events, setEvents] = useState<EventSummary[]>([])
  const [totalPages, setTotalPages] = useState(0)
  const [pageNumber, setPageNumber] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string>()
  const [retry, setRetry] = useState(0)
  const [editor, setEditor] = useState<EditorState>(null)
  const [seatsEventId, setSeatsEventId] = useState<string>()
  const [pending, setPending] = useState<string>()
  const [itemErrors, setItemErrors] = useState<Record<string, string>>({})
  const [notice, setNotice] = useState<string>()

  const loadEvents = useCallback(
    async (signal: AbortSignal) => {
      if (!session || session.user.role !== 'ADMIN') return
      setLoading(true)
      setError(undefined)
      try {
        const page = await fetchEvents({ page: pageNumber, limit: 50 }, signal)
        if (!signal.aborted) {
          setEvents(page.data)
          setTotalPages(page.meta.totalPages)
        }
      } catch (loadError) {
        if (signal.aborted) return
        if (isUnauthorized(loadError)) {
          endSession()
          return
        }
        setError(
          loadError instanceof Error
            ? loadError.message
            : 'Unable to load events. Please try again.',
        )
      } finally {
        if (!signal.aborted) setLoading(false)
      }
    },
    [session, endSession, pageNumber],
  )

  useEffect(() => {
    const controller = new AbortController()
    // This request synchronizes the rendered list with server state.
    // eslint-disable-next-line react/set-state-in-effect
    void loadEvents(controller.signal)
    return () => controller.abort()
  }, [loadEvents, retry])

  if (!session) return <Navigate replace to="/login" />
  if (session.user.role !== 'ADMIN') return <Navigate replace to="/events" />
  const activeSession = session

  async function submitEvent(submission: EventFormSubmission) {
    setPending('event')
    setError(undefined)
    setNotice(undefined)
    try {
      if (submission.mode === 'create') {
        await createManagedEvent(submission.event, activeSession.accessToken)
        setNotice('Event created successfully.')
        setPageNumber(1)
      } else {
        const selected = editor && editor !== 'create' ? editor.event : undefined
        if (!selected) throw new Error('Choose an event to edit.')
        await updateManagedEvent(selected.id, submission.event, activeSession.accessToken)
        setNotice('Event updated successfully.')
      }
      setEditor(null)
      setRetry((value) => value + 1)
    } catch (mutationError) {
      handleMutationError(mutationError, 'event')
    } finally {
      setPending(undefined)
    }
  }

  async function addSeats(eventId: string, seats: number) {
    setPending(eventId)
    setItemErrors((current) => ({ ...current, [eventId]: '' }))
    try {
      await addManagedEventSeats(eventId, seats, activeSession.accessToken)
      setNotice('Event inventory updated successfully.')
      setSeatsEventId(undefined)
      setRetry((value) => value + 1)
    } catch (mutationError) {
      handleMutationError(mutationError, eventId)
    } finally {
      setPending(undefined)
    }
  }

  async function archiveEvent(event: EventSummary) {
    setPending(event.id)
    setItemErrors((current) => ({ ...current, [event.id]: '' }))
    try {
      await archiveManagedEvent(event.id, activeSession.accessToken)
      setNotice(`${event.name} was archived.`)
      setRetry((value) => value + 1)
    } catch (mutationError) {
      handleMutationError(mutationError, event.id)
    } finally {
      setPending(undefined)
    }
  }

  function handleMutationError(mutationError: unknown, key: string) {
    if (isUnauthorized(mutationError)) {
      endSession()
      return
    }
    const message = mutationError instanceof Error
      ? mutationError.message
      : 'The event could not be saved. Please try again.'
    if (key === 'event') setError(message)
    else setItemErrors((current) => ({ ...current, [key]: message }))
  }

  return (
    <main className="min-h-screen bg-[#f7f4ec] px-5 py-5 text-stone-950 sm:px-8">
      <div className="mx-auto max-w-7xl">
        <AppNavigation />
        <section aria-labelledby="admin-events-title" className="pb-12 pt-8">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-800">
            Administrator workspace
          </p>
          <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-4xl font-semibold tracking-tight" id="admin-events-title">
                Manage events
              </h1>
              <p className="mt-3 max-w-2xl text-stone-600">
                Create and update upcoming listings, adjust inventory, or archive an event.
              </p>
            </div>
            <button
              className="rounded-xl bg-emerald-950 px-5 py-3 font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
              onClick={() => {
                setError(undefined)
                setEditor('create')
              }}
              type="button"
            >
              Create event
            </button>
          </div>

          {notice && <p className="mt-5 rounded-xl bg-emerald-50 p-4 text-emerald-950" role="status">{notice}</p>}
          {error && (
            <div className="mt-6 rounded-xl border border-red-200 bg-red-50 p-5">
              <p role="alert">{error}</p>
              <button className="mt-3 font-semibold underline" onClick={() => setRetry((value) => value + 1)} type="button">Retry</button>
            </div>
          )}
          {editor && (
            <section className="mt-8 rounded-2xl border border-stone-200 bg-white p-5 sm:p-8">
              {editor === 'create' ? (
                <EventForm
                  error={error}
                  isSubmitting={pending === 'event'}
                  mode="create"
                  onSubmit={submitEvent}
                />
              ) : (
                <EventForm
                  error={error}
                  event={toFormRecord(editor.event)}
                  isSubmitting={pending === 'event'}
                  mode="edit"
                  onSubmit={submitEvent}
                />
              )}
              <button className="mt-5 rounded-lg border border-stone-300 px-4 py-2 font-semibold" onClick={() => setEditor(null)} type="button">Close form</button>
            </section>
          )}

          {loading && <p className="mt-8 rounded-xl bg-white p-6" role="status">Loading upcoming events…</p>}
          {!loading && !error && events.length === 0 && !editor && (
            <p className="mt-8 rounded-xl border border-stone-200 bg-white p-8 text-center">No upcoming events to manage.</p>
          )}
          {!loading && !error && events.length > 0 && (
            <>
            <ul aria-label="Upcoming events to manage" className="mt-8 grid gap-5">
              {events.map((event) => (
                <li className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-7" key={event.id}>
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <h2 className="text-xl font-semibold">{event.name}</h2>
                      <p className="mt-1 text-sm text-stone-600">{event.eventCode} · {event.venue}</p>
                      <p className="mt-2 text-sm text-stone-600">
                        {event.availableTickets} tickets · {event.ticketPrice} INR
                      </p>
                    </div>
                      <time className="text-sm text-stone-600" dateTime={event.startsAt}>{formatIndiaDateTime(event.startsAt)}</time>
                  </div>
                  <div className="mt-5 flex flex-wrap gap-3">
                    <button className="rounded-lg border border-stone-300 px-4 py-2 font-semibold" onClick={() => { setError(undefined); setEditor({ event }) }} type="button">Edit event</button>
                    <button className="rounded-lg border border-stone-300 px-4 py-2 font-semibold" onClick={() => setSeatsEventId((current) => current === event.id ? undefined : event.id)} type="button">Add seats</button>
                    <ArchiveEventControl
                      error={itemErrors[event.id]}
                      eventName={event.name}
                      isArchiving={pending === event.id}
                      onArchive={() => void archiveEvent(event)}
                    />
                  </div>
                  {seatsEventId === event.id && (
                    <div className="mt-5 max-w-md">
                      <AddSeatsForm
                        error={itemErrors[event.id]}
                        isSubmitting={pending === event.id}
                        onSubmit={(seats) => void addSeats(event.id, seats)}
                      />
                    </div>
                  )}
                </li>
              ))}
            </ul>
            {totalPages > 1 && (
              <nav aria-label="Admin event pages" className="mt-6 flex items-center justify-center gap-4">
                <button className="rounded-lg border border-stone-300 bg-white px-4 py-2 font-semibold disabled:opacity-50" disabled={pageNumber <= 1} onClick={() => setPageNumber((value) => value - 1)} type="button">Previous page</button>
                <span aria-live="polite">Page {pageNumber} of {totalPages}</span>
                <button className="rounded-lg border border-stone-300 bg-white px-4 py-2 font-semibold disabled:opacity-50" disabled={pageNumber >= totalPages} onClick={() => setPageNumber((value) => value + 1)} type="button">Next page</button>
              </nav>
            )}
            </>
          )}
        </section>
      </div>
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <AppFooter />
      </div>
    </main>
  )
}

function toFormRecord(event: EventSummary): EventFormRecord {
  return {
    id: event.id,
    eventCode: event.eventCode,
    name: event.name,
    venue: event.venue,
    category: event.category,
    startsAt: event.startsAt,
    ticketPrice: event.ticketPrice,
    availableTickets: event.availableTickets,
  }
}

function isUnauthorized(error: unknown): boolean {
  return (
    (error instanceof EventManagementApiError || error instanceof EventsApiError) &&
    error.statusCode === 401
  )
}
