import { useEffect, useState, type FormEvent } from "react";
import type { EventSummary } from "../events/events.api";
import { formatTicketPrice } from "../events/event-formatting";
import {
  calculateBookingTotal,
  getMaximumBookableTickets,
} from "./booking-money";
import { bookTickets, type BookingReceipt } from "./bookings.api";

const MAX_TIMEOUT_MS = 2_147_483_647;

interface BookTicketsFormProps {
  event: EventSummary;
  accessToken: string;
  onBooked?: (receipt: BookingReceipt) => void;
  onUnauthorized?: () => void;
}

function BookTicketsForm({
  event,
  accessToken,
  onBooked,
  onUnauthorized,
}: BookTicketsFormProps) {
  const maximumTickets = getMaximumBookableTickets(
    event.ticketPrice,
    event.availableTickets,
  );
  const isSoldOut = event.availableTickets === 0;
  const [isStarted, setIsStarted] = useState<boolean>();
  const canBook = maximumTickets > 0 && !isSoldOut && isStarted === false;
  const [ticketCount, setTicketCount] = useState("1");
  const [validationError, setValidationError] = useState<string>();
  const [requestError, setRequestError] = useState<string>();
  const [receipt, setReceipt] = useState<BookingReceipt>();
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let startTimer: number | undefined;
    const updateStartState = () => {
      const startsAt = Date.parse(event.startsAt);
      const delay = startsAt - Date.now();
      if (!Number.isFinite(startsAt) || delay <= 0) {
        setIsStarted(true);
        return;
      }

      setIsStarted(false);
      startTimer = window.setTimeout(
        updateStartState,
        Math.min(delay, MAX_TIMEOUT_MS),
      );
    };
    const availabilityTimer = window.setTimeout(updateStartState, 0);

    return () => {
      window.clearTimeout(availabilityTimer);
      if (startTimer !== undefined) {
        window.clearTimeout(startTimer);
      }
    };
  }, [event.startsAt]);

  const parsedTicketCount = Number(ticketCount);
  const total = calculateBookingTotal(event.ticketPrice, parsedTicketCount);
  const isValidCount =
    total !== undefined &&
    parsedTicketCount >= 1 &&
    parsedTicketCount <= maximumTickets;

  async function submitBooking(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    setValidationError(undefined);
    setRequestError(undefined);

    if (!isValidCount) {
      setValidationError(
        `Choose a whole number between 1 and ${maximumTickets}.`,
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const booking = await bookTickets(
        event.id,
        parsedTicketCount,
        accessToken,
      );
      setReceipt(booking);
      onBooked?.(booking);
    } catch (error) {
      if (error instanceof Error && 'statusCode' in error && error.statusCode === 401) {
        onUnauthorized?.()
      }
      setRequestError(
        error instanceof Error
          ? error.message
          : "Unable to reserve tickets. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  if (receipt) {
    return (
      <div
        aria-label="Booking confirmed"
        className="rounded-xl border border-emerald-800/20 bg-emerald-50 p-4 text-emerald-950"
        role="status"
      >
        <p className="font-semibold">Booking confirmed</p>
        <p className="mt-1 text-sm">
          {receipt.ticketCount} ticket
          {receipt.ticketCount === 1 ? "" : "s"} for{" "}
          {formatTicketPrice(receipt.totalPrice)}.
        </p>
      </div>
    );
  }

  return (
    <section
      aria-labelledby={`booking-title-${event.id}`}
      className="rounded-2xl border border-emerald-950/10 bg-white/80 p-4 shadow-sm"
    >
      <h3
        className="font-semibold text-emerald-950"
        id={`booking-title-${event.id}`}
      >
        Reserve tickets
      </h3>
      <p className="mt-1 text-sm text-stone-600">
        {formatTicketPrice(event.ticketPrice)} per ticket
      </p>

      {isSoldOut ? (
        <p className="mt-3 text-sm text-stone-600">Tickets are sold out.</p>
      ) : isStarted ? (
        <p className="mt-3 text-sm text-stone-600">
          This event has already started.
        </p>
      ) : maximumTickets === 0 ? (
        <p className="mt-3 text-sm text-stone-600">
          Tickets are unavailable for this booking amount.
        </p>
      ) : null}

      <form
        aria-busy={isSubmitting}
        className="mt-4 space-y-3"
        onSubmit={submitBooking}
      >
        <div>
          <label
            className="mb-1 block text-sm font-medium text-stone-800"
            htmlFor={`ticket-count-${event.id}`}
          >
            Number of tickets
          </label>
          <input
            aria-describedby={`ticket-count-help-${event.id}`}
            aria-invalid={Boolean(validationError)}
            className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={!canBook || isSubmitting}
            id={`ticket-count-${event.id}`}
            max={maximumTickets}
            min={1}
            name="tickets"
            onChange={(changeEvent) => {
              setTicketCount(changeEvent.currentTarget.value);
              setValidationError(undefined);
              setRequestError(undefined);
            }}
            onInvalid={(invalidEvent) => {
              invalidEvent.preventDefault();
              setValidationError(
                `Choose a whole number between 1 and ${maximumTickets}.`,
              );
            }}
            required
            step={1}
            type="number"
            value={ticketCount}
          />
          <span className="sr-only" id={`ticket-count-help-${event.id}`}>
            Select between 1 and {maximumTickets} tickets.
          </span>
        </div>
        <p aria-live="polite" className="text-sm font-medium text-stone-800">
          Total:{" "}
          {total && parsedTicketCount <= maximumTickets
            ? formatTicketPrice(total)
            : "—"}
        </p>

        {(validationError ?? requestError) ? (
          <p
            aria-live="assertive"
            className="text-sm text-red-800"
            role="alert"
          >
            {validationError ?? requestError}
          </p>
        ) : null}

        <button
          className="w-full rounded-lg bg-emerald-950 px-4 py-2.5 font-semibold text-amber-50 transition hover:bg-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
          disabled={!canBook || isSubmitting}
          type="submit"
        >
          {isSubmitting ? "Reserving..." : "Reserve tickets"}
        </button>
      </form>
    </section>
  );
}

export default BookTicketsForm;
