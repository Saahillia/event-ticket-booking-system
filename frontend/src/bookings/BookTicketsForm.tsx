import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router";
import type { EventSummary } from "../events/events.api";
import { formatTicketPrice } from "../events/event-formatting";
import { formatIndiaDateTime } from "../india-time";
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
  const [isConfirmationOpen, setIsConfirmationOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const confirmationRef = useRef<HTMLDivElement>(null);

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

  const dismissConfirmation = useCallback(() => {
    setIsConfirmationOpen(false);
    if (receipt) onBooked?.(receipt);
  }, [onBooked, receipt]);

  useEffect(() => {
    if (!isConfirmationOpen) return;

    const previousFocus = document.activeElement;
    const dialog = confirmationRef.current;
    dialog?.focus();

    function keepFocusInside(event: KeyboardEvent) {
      if (event.key === "Escape") {
        dismissConfirmation();
        return;
      }
      if (event.key !== "Tab" || !dialog) return;

      const focusable = dialog.querySelectorAll<HTMLElement>(
        'a[href], button:not(:disabled)',
      );
      const first = focusable.item(0);
      const last = focusable.item(focusable.length - 1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }

    document.addEventListener("keydown", keepFocusInside);
    return () => {
      document.removeEventListener("keydown", keepFocusInside);
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus();
      }
    };
  }, [dismissConfirmation, isConfirmationOpen]);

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
      setIsConfirmationOpen(true);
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
      <>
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
          <Link
            className="mt-3 inline-flex font-semibold underline underline-offset-4"
            to="/my-bookings"
          >
            View my bookings
          </Link>
        </div>
        {isConfirmationOpen && (
          <div className="fixed inset-0 z-[100] grid place-items-center bg-emerald-950/65 p-4 backdrop-blur-sm">
            <div
              aria-labelledby="booking-confirmation-title"
              aria-modal="true"
              className="w-full max-w-lg rounded-3xl border border-emerald-950/10 bg-[#fffdf8] p-6 shadow-2xl sm:p-8"
              ref={confirmationRef}
              role="dialog"
              tabIndex={-1}
            >
              <div aria-hidden="true" className="mb-5 grid h-12 w-12 place-items-center rounded-2xl bg-emerald-100 text-2xl text-emerald-950">✓</div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-800">Reservation complete</p>
              <h3 className="mt-2 text-2xl font-semibold text-stone-950" id="booking-confirmation-title">
                Booking confirmed
              </h3>
              <p className="mt-3 text-stone-700">
                {receipt.ticketCount} ticket{receipt.ticketCount === 1 ? "" : "s"} reserved for {receipt.eventName} at {formatTicketPrice(receipt.totalPrice)}. You can find the full details in My bookings.
              </p>
              <dl className="mt-5 rounded-2xl bg-emerald-50 p-4 text-sm">
                <div className="mb-3">
                  <dt className="font-medium text-stone-600">Event date and time</dt>
                  <dd className="mt-1 font-semibold text-emerald-950">{formatIndiaDateTime(event.startsAt)}</dd>
                </div>
                <dt className="font-medium text-stone-600">Booking ID</dt>
                <dd className="mt-1 break-all font-mono font-semibold text-emerald-950">{receipt.id}</dd>
              </dl>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  className="inline-flex min-h-11 items-center justify-center rounded-xl bg-emerald-950 px-5 py-3 font-semibold text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
                  to="/my-bookings"
                >
                  View my bookings
                </Link>
                <button
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-stone-300 px-5 py-3 font-semibold text-stone-800 hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
                  onClick={dismissConfirmation}
                  type="button"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </>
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
