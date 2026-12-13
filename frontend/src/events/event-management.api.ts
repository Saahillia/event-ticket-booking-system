import { apiUrl } from '../api/api-url'

import type { CreateEventFormData, EventFormFields } from './event.types'
import type {
  ArchivedEventPage,
  ArchivedEventSummary,
  EventSummary,
} from './events.api'

export class EventManagementApiError extends Error {
  readonly statusCode: number

  constructor(message: string, statusCode: number) {
    super(message)
    this.name = 'EventManagementApiError'
    this.statusCode = statusCode
  }
}

export async function fetchArchivedManagedEvents(
  page: number,
  limit: number,
  accessToken: string,
  signal: AbortSignal,
): Promise<ArchivedEventPage> {
  if (
    !Number.isSafeInteger(page) || page < 1 || page > 10_000 ||
    !Number.isSafeInteger(limit) || limit < 1 || limit > 50
  ) {
    throw new RangeError('Archived event pagination is outside the supported range.')
  }

  const parameters = new URLSearchParams({ page: String(page), limit: String(limit) })
  const payload = await sendRequest(
    `/api/events/archived?${parameters.toString()}`,
    'GET',
    undefined,
    accessToken,
    signal,
  )
  if (!isArchivedEventPage(payload)) {
    throw new EventManagementApiError(
      'The event service returned an invalid archived-events response.',
      200,
    )
  }

  return {
    data: payload.data.map(toArchivedEventSummary),
    meta: { ...payload.meta },
  }
}

export function createManagedEvent(
  event: CreateEventFormData,
  accessToken: string,
): Promise<EventSummary> {
  return sendEvent('/api/events', 'POST', event, accessToken)
}

export function updateManagedEvent(
  id: string,
  event: EventFormFields,
  accessToken: string,
): Promise<EventSummary> {
  return sendEvent(
    `/api/events/${encodeURIComponent(id)}`,
    'PUT',
    event,
    accessToken,
  )
}

export async function addManagedEventSeats(
  id: string,
  seats: number,
  accessToken: string,
): Promise<{ id: string; availableTickets: number; added: number }> {
  if (!Number.isSafeInteger(seats) || seats < 1 || seats > 2_147_483_647) {
    throw new RangeError('Seats must be a positive whole number within the supported range.')
  }
  const payload = await sendRequest(
    `/api/events/${encodeURIComponent(id)}/add-seats`,
    'POST',
    { seats },
    accessToken,
  )
  if (
    !isRecord(payload) ||
    payload.id !== id ||
    !Number.isSafeInteger(payload.availableTickets) ||
    !Number.isSafeInteger(payload.added)
  ) {
    throw new EventManagementApiError('The event service returned an invalid response.', 200)
  }
  return {
    id,
    availableTickets: payload.availableTickets as number,
    added: payload.added as number,
  }
}

export async function archiveManagedEvent(
  id: string,
  accessToken: string,
): Promise<void> {
  const payload = await sendRequest(
    `/api/events/${encodeURIComponent(id)}`,
    'DELETE',
    undefined,
    accessToken,
  )
  if (!isRecord(payload) || payload.id !== id || typeof payload.message !== 'string') {
    throw new EventManagementApiError('The event service returned an invalid response.', 200)
  }
}

async function sendEvent(
  endpoint: string,
  method: 'POST' | 'PUT',
  body: unknown,
  accessToken: string,
): Promise<EventSummary> {
  const payload = await sendRequest(endpoint, method, body, accessToken)
  if (!isEventSummary(payload)) {
    throw new EventManagementApiError('The event service returned an invalid response.', 200)
  }
  return {
    id: payload.id,
    eventCode: payload.eventCode,
    name: payload.name,
    venue: payload.venue,
    category: payload.category,
    startsAt: payload.startsAt,
    ticketPrice: payload.ticketPrice,
    availableTickets: payload.availableTickets,
  }
}

async function sendRequest(
  endpoint: string,
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  body: unknown,
  accessToken: string,
  signal?: AbortSignal,
): Promise<unknown> {
  const response = await fetch(apiUrl(endpoint), {
    method,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    ...(signal ? { signal } : {}),
  })
  let payload: unknown
  try {
    payload = await response.json()
  } catch {
    throw new EventManagementApiError(
      'The event service returned an unreadable response.',
      response.status,
    )
  }
  if (!response.ok) {
    throw new EventManagementApiError(
      readErrorMessage(payload) ?? `Event request failed (${response.status}).`,
      response.status,
    )
  }
  return payload
}

function isArchivedEventPage(value: unknown): value is ArchivedEventPage {
  if (!isRecord(value) || !Array.isArray(value.data) || !isRecord(value.meta)) {
    return false
  }

  const { total, page, limit, totalPages } = value.meta
  return (
    Number.isSafeInteger(total) && (total as number) >= 0 &&
    Number.isSafeInteger(page) && (page as number) >= 1 &&
    Number.isSafeInteger(limit) && (limit as number) >= 1 && (limit as number) <= 50 &&
    Number.isSafeInteger(totalPages) && (totalPages as number) >= 0 &&
    value.data.length <= (limit as number) &&
    value.data.every(isArchivedEventSummary)
  )
}

function isArchivedEventSummary(value: unknown): value is ArchivedEventSummary {
  return (
    isEventSummary(value) &&
    'archivedAt' in value &&
    typeof value.archivedAt === 'string' &&
    Number.isFinite(Date.parse(value.archivedAt))
  )
}

function toArchivedEventSummary(value: ArchivedEventSummary): ArchivedEventSummary {
  return {
    id: value.id,
    eventCode: value.eventCode,
    name: value.name,
    venue: value.venue,
    category: value.category,
    startsAt: value.startsAt,
    ticketPrice: value.ticketPrice,
    availableTickets: value.availableTickets,
    archivedAt: value.archivedAt,
  }
}

function isEventSummary(value: unknown): value is EventSummary {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.eventCode === 'string' &&
    typeof value.name === 'string' &&
    typeof value.venue === 'string' &&
    typeof value.category === 'string' &&
    EVENT_CATEGORIES.has(value.category) &&
    typeof value.startsAt === 'string' &&
    Number.isFinite(Date.parse(value.startsAt)) &&
    typeof value.ticketPrice === 'string' &&
    MONEY_PATTERN.test(value.ticketPrice) &&
    Number.isSafeInteger(value.availableTickets) &&
    (value.availableTickets as number) >= 0
  )
}

const EVENT_CATEGORIES = new Set<string>([
  'CONCERT',
  'CONFERENCE',
  'SPORTS',
  'THEATRE',
  'OTHER',
])
const MONEY_PATTERN = /^(?:0|[1-9]\d{0,7})\.\d{2}$/

function readErrorMessage(value: unknown): string | undefined {
  if (!isRecord(value) || !('message' in value)) return undefined
  if (typeof value.message === 'string') return value.message
  if (Array.isArray(value.message) && value.message.every((item) => typeof item === 'string')) {
    return value.message.join(' ')
  }
  return undefined
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
