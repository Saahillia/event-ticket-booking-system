import { apiUrl } from '../api/api-url'

export interface BookingReceipt {
  id: string;
  eventId: string;
  eventName: string;
  ticketCount: number;
  unitPriceAtBooking: string;
  totalPrice: string;
  status: "CONFIRMED";
  bookedAt: string;
}

const TICKET_PRICE_PATTERN = /^(?:0|[1-9]\d{0,7})(?:\.\d{1,2})?$/;

export class BookingApiError extends Error {
  readonly statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = "BookingApiError";
    this.statusCode = statusCode;
  }
}

export async function bookTickets(
  eventId: string,
  tickets: number,
  accessToken: string,
): Promise<BookingReceipt> {
  const response = await fetch(
    apiUrl(`/api/events/${encodeURIComponent(eventId)}/book`),
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ tickets }),
    },
  );
  const payload = await readResponseBody(response);

  if (!response.ok) {
    throw new BookingApiError(
      readErrorMessage(payload) ??
        `Booking request failed (${response.status}).`,
      response.status,
    );
  }

  if (!isBookingReceipt(payload)) {
    throw new Error("The booking service returned an invalid response.");
  }

  return payload;
}

async function readResponseBody(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    throw new BookingApiError(
      "The booking service returned an unreadable response.",
      response.status,
    );
  }
}

function readErrorMessage(payload: unknown): string | undefined {
  if (!isRecord(payload) || !("message" in payload)) {
    return undefined;
  }
  if (typeof payload.message === "string") {
    return payload.message;
  }
  if (
    Array.isArray(payload.message) &&
    payload.message.every((message) => typeof message === "string")
  ) {
    return payload.message.join(" ");
  }
  return undefined;
}

function isBookingReceipt(value: unknown): value is BookingReceipt {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.eventId === "string" &&
    typeof value.eventName === "string" &&
    typeof value.ticketCount === "number" &&
    Number.isSafeInteger(value.ticketCount) &&
    value.ticketCount >= 1 &&
    typeof value.unitPriceAtBooking === "string" &&
    TICKET_PRICE_PATTERN.test(value.unitPriceAtBooking) &&
    typeof value.totalPrice === "string" &&
    TICKET_PRICE_PATTERN.test(value.totalPrice) &&
    value.status === "CONFIRMED" &&
    typeof value.bookedAt === "string" &&
    Number.isFinite(Date.parse(value.bookedAt))
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
