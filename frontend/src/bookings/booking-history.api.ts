import { apiUrl } from '../api/api-url'

export interface BookingHistoryItem {
  id: string
  eventId: string
  eventName: string
  eventStartsAt: string
  venue: string
  ticketCount: number
  unitPriceAtBooking: string
  totalPrice: string
  status: 'CONFIRMED' | 'CANCELLED'
  bookedAt: string
  cancelledAt: string | null
}

export interface BookingHistoryPage {
  data: BookingHistoryItem[]
  meta: { total: number; page: number; limit: number; totalPages: number }
}

export class BookingHistoryApiError extends Error {
  readonly statusCode: number

  constructor(
    message: string,
    statusCode: number,
  ) {
    super(message)
    this.name = 'BookingHistoryApiError'
    this.statusCode = statusCode
  }
}

export async function fetchMyBookings(
  accessToken: string,
  page = 1,
  limit = 20,
  signal?: AbortSignal,
): Promise<BookingHistoryPage> {
  if (!Number.isInteger(page) || page < 1 || page > 10_000) {
    throw new RangeError('Booking history page must be between 1 and 10,000.')
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
    throw new RangeError('Booking history limit must be between 1 and 50.')
  }

  const response = await fetch(apiUrl(`/api/bookings/me?page=${page}&limit=${limit}`), {
    headers: { Authorization: `Bearer ${accessToken}` },
    signal,
  })
  const payload = await readPayload(response)

  if (!response.ok) {
    throw new BookingHistoryApiError(
      readErrorMessage(payload) ?? `Unable to load bookings (${response.status}).`,
      response.status,
    )
  }
  if (!isHistoryPage(payload)) {
    throw new BookingHistoryApiError(
      'The booking service returned an invalid response.',
      response.status,
    )
  }
  return {
    data: payload.data.map((booking) => ({
      id: booking.id,
      eventId: booking.eventId,
      eventName: booking.eventName,
      eventStartsAt: booking.eventStartsAt,
      venue: booking.venue,
      ticketCount: booking.ticketCount,
      unitPriceAtBooking: booking.unitPriceAtBooking,
      totalPrice: booking.totalPrice,
      status: booking.status,
      bookedAt: booking.bookedAt,
      cancelledAt: booking.cancelledAt,
    })),
    meta: {
      total: payload.meta.total,
      page: payload.meta.page,
      limit: payload.meta.limit,
      totalPages: payload.meta.totalPages,
    },
  }
}

export async function cancelMyBooking(
  bookingId: string,
  accessToken: string,
): Promise<void> {
  const response = await fetch(
    apiUrl(`/api/bookings/${encodeURIComponent(bookingId)}/cancel`),
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  )
  const payload = await readPayload(response)
  if (!response.ok) {
    throw new BookingHistoryApiError(
      readErrorMessage(payload) ?? `Unable to cancel booking (${response.status}).`,
      response.status,
    )
  }
  if (
    !isRecord(payload) ||
    payload.id !== bookingId ||
    payload.status !== 'CANCELLED' ||
    typeof payload.cancelledAt !== 'string' ||
    !Number.isFinite(Date.parse(payload.cancelledAt))
  ) {
    throw new BookingHistoryApiError(
      'The booking service returned an invalid cancellation response.',
      response.status,
    )
  }
}

async function readPayload(response: Response): Promise<unknown> {
  try {
    return await response.json()
  } catch {
    throw new BookingHistoryApiError(
      'The booking service returned an unreadable response.',
      response.status,
    )
  }
}

function isHistoryPage(value: unknown): value is BookingHistoryPage {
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
    page <= 10_000 &&
    typeof limit === 'number' &&
    Number.isSafeInteger(limit) &&
    limit >= 1 &&
    limit <= 50 &&
    typeof totalPages === 'number' &&
    Number.isSafeInteger(totalPages) &&
    totalPages >= 0 &&
    value.data.length <= limit &&
    value.data.every(isHistoryItem)
  )
}

function isHistoryItem(value: unknown): value is BookingHistoryItem {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.eventId === 'string' &&
    typeof value.eventName === 'string' &&
    value.eventName.length > 0 &&
    value.eventName.length <= 200 &&
    typeof value.eventStartsAt === 'string' &&
    Number.isFinite(Date.parse(value.eventStartsAt)) &&
    typeof value.venue === 'string' &&
    value.venue.length > 0 &&
    value.venue.length <= 200 &&
    Number.isSafeInteger(value.ticketCount) &&
    (value.ticketCount as number) >= 1 &&
    typeof value.unitPriceAtBooking === 'string' &&
    MONEY_PATTERN.test(value.unitPriceAtBooking) &&
    typeof value.totalPrice === 'string' &&
    MONEY_PATTERN.test(value.totalPrice) &&
    (value.status === 'CONFIRMED' || value.status === 'CANCELLED') &&
    typeof value.bookedAt === 'string' &&
    Number.isFinite(Date.parse(value.bookedAt)) &&
    (value.cancelledAt === null ||
      (typeof value.cancelledAt === 'string' &&
        Number.isFinite(Date.parse(value.cancelledAt))))
  )
}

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

const MONEY_PATTERN = /^(?:0|[1-9]\d{0,7})\.\d{2}$/
