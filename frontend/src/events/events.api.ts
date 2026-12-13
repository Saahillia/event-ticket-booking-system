import { apiUrl } from '../api/api-url'

export const EVENT_CATEGORIES = [
  'CONCERT',
  'CONFERENCE',
  'SPORTS',
  'THEATRE',
  'OTHER',
] as const

export type EventCategory = (typeof EVENT_CATEGORIES)[number]

export interface EventSummary {
  id: string
  eventCode: string
  name: string
  venue: string
  category: EventCategory
  startsAt: string
  ticketPrice: string
  availableTickets: number
}

export interface EventSearchCriteria {
  page: number
  limit: number
  name?: string
  venue?: string
  category?: EventCategory
  startDate?: string
  endDate?: string
  minPrice?: string
  maxPrice?: string
}

export interface EventPage {
  data: EventSummary[]
  meta: {
    total: number
    page: number
    limit: number
    totalPages: number
  }
}

export interface ArchivedEventSummary extends EventSummary {
  archivedAt: string
}

export interface ArchivedEventPage {
  data: ArchivedEventSummary[]
  meta: EventPage['meta']
}

const CATEGORY_SET = new Set<string>(EVENT_CATEGORIES)
const TICKET_PRICE_PATTERN = /^(?:0|[1-9]\d{0,7})(?:\.\d{1,2})?$/

export class EventsApiError extends Error {
  readonly statusCode: number

  constructor(message: string, statusCode: number) {
    super(message)
    this.name = 'EventsApiError'
    this.statusCode = statusCode
  }
}

export async function fetchEvents(
  criteria: EventSearchCriteria,
  signal: AbortSignal,
): Promise<EventPage> {
  const searchCriteria = Object.entries(criteria).filter(
    ([key, value]) => key !== 'page' && key !== 'limit' && value !== undefined,
  )
  const parameters = new URLSearchParams({
    page: String(criteria.page),
    limit: String(criteria.limit),
  })

  for (const [key, value] of searchCriteria) {
    parameters.set(key, String(value))
  }

  const endpoint =
    searchCriteria.length > 0 ? '/api/events/search' : '/api/events'
  const response = await fetch(apiUrl(`${endpoint}?${parameters.toString()}`), { signal })
  const payload: unknown = await readResponseBody(response)

  if (!response.ok) {
    throw new EventsApiError(
      readErrorMessage(payload) ?? `Request failed (${response.status}).`,
      response.status,
    )
  }

  if (!isEventPage(payload)) {
    throw new Error('The event service returned an invalid response.')
  }

  return payload
}

async function readResponseBody(response: Response): Promise<unknown> {
  try {
    return await response.json()
  } catch {
    throw new Error('The event service returned an unreadable response.')
  }
}

function readErrorMessage(payload: unknown): string | undefined {
  if (!isRecord(payload) || !('message' in payload)) {
    return undefined
  }
  if (typeof payload.message === 'string') {
    return payload.message
  }
  if (
    Array.isArray(payload.message) &&
    payload.message.every((message) => typeof message === 'string')
  ) {
    return payload.message.join(' ')
  }
  return undefined
}

function isEventPage(value: unknown): value is EventPage {
  if (!isRecord(value) || !Array.isArray(value.data) || !isRecord(value.meta)) {
    return false
  }

  const { total, page, limit, totalPages } = value.meta
  return (
    typeof total === 'number' &&
    Number.isSafeInteger(total) &&
    total >= 0 &&
    typeof page === 'number' &&
    Number.isSafeInteger(page) &&
    page >= 1 &&
    typeof limit === 'number' &&
    Number.isSafeInteger(limit) &&
    limit >= 1 &&
    limit <= 50 &&
    typeof totalPages === 'number' &&
    Number.isSafeInteger(totalPages) &&
    totalPages >= 0 &&
    value.data.length <= limit &&
    value.data.every(isEventSummary)
  )
}

function isEventSummary(value: unknown): value is EventSummary {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.eventCode === 'string' &&
    typeof value.name === 'string' &&
    typeof value.venue === 'string' &&
    typeof value.category === 'string' &&
    CATEGORY_SET.has(value.category) &&
    typeof value.startsAt === 'string' &&
    Number.isFinite(Date.parse(value.startsAt)) &&
    typeof value.ticketPrice === 'string' &&
    TICKET_PRICE_PATTERN.test(value.ticketPrice) &&
    typeof value.availableTickets === 'number' &&
    Number.isSafeInteger(value.availableTickets) &&
    value.availableTickets >= 0
  )
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}
