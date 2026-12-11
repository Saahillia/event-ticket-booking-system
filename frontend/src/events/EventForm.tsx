import { useState } from "react";
import type { FormEvent } from "react";
import { eventCategories } from "./event.types";
import type {
  EventCategory,
  EventFormFields,
  EventFormRecord,
  EventFormSubmission,
} from "./event.types";

interface BaseEventFormProps {
  onSubmit: (submission: EventFormSubmission) => void;
  isSubmitting?: boolean;
  error?: string;
}

type EventFormProps = BaseEventFormProps &
  (
    { mode: "create"; event?: never } | { mode: "edit"; event: EventFormRecord }
  );

const MAX_POSTGRES_INTEGER = 2_147_483_647;
const PRICE_PATTERN = /^(?:0|[1-9]\d{0,7})(?:\.\d{1,2})?$/;

function EventForm(props: EventFormProps) {
  const { mode, onSubmit, isSubmitting = false, error } = props;
  const event = mode === "edit" ? props.event : undefined;
  const [validationError, setValidationError] = useState<string>();

  const clearValidationError = () => setValidationError(undefined);

  const handleSubmit = (formEvent: FormEvent<HTMLFormElement>) => {
    formEvent.preventDefault();
    const formData = new FormData(formEvent.currentTarget);
    const category = readFormString(formData, "category");
    if (!isEventCategory(category)) {
      setValidationError("Select a valid event category.");
      return;
    }

    const fields: EventFormFields = {
      eventCode: readFormString(formData, "eventCode"),
      name: readFormString(formData, "name"),
      venue: readFormString(formData, "venue"),
      category,
      startsAt: "",
      ticketPrice: readFormString(formData, "ticketPrice"),
    };

    if (!PRICE_PATTERN.test(fields.ticketPrice)) {
      setValidationError("Enter an INR price with up to two decimal places.");
      return;
    }

    const localStart = readFormString(formData, "startsAt");
    const startInstant = new Date(localStart);
    if (Number.isNaN(startInstant.getTime())) {
      setValidationError("Enter a valid event start time.");
      return;
    }
    if (mode === "create" && startInstant.getTime() <= Date.now()) {
      setValidationError("Choose a future event start time.");
      return;
    }

    fields.startsAt = startInstant.toISOString();
    clearValidationError();

    if (mode === "create") {
      const availableTickets = Number(
        readFormString(formData, "availableTickets"),
      );
      if (
        !Number.isSafeInteger(availableTickets) ||
        availableTickets < 0 ||
        availableTickets > MAX_POSTGRES_INTEGER
      ) {
        setValidationError(
          "Enter an initial inventory between 0 and 2147483647.",
        );
        return;
      }

      onSubmit({
        mode: "create",
        event: { ...fields, availableTickets },
      });
      return;
    }

    onSubmit({ mode: "edit", event: fields });
  };

  const displayedError = validationError ?? error;

  return (
    <section
      aria-labelledby="event-form-title"
      className="mx-auto w-full max-w-2xl"
    >
      <h1
        className="mb-6 text-3xl font-semibold tracking-tight"
        id="event-form-title"
      >
        {mode === "create" ? "Create event" : "Edit event"}
      </h1>
      <form
        aria-busy={isSubmitting}
        className="space-y-5"
        onSubmit={handleSubmit}
      >
        <div>
          <label
            className="mb-1 block text-sm font-medium"
            htmlFor="event-code"
          >
            Event code
          </label>
          <input
            className={inputClassName}
            defaultValue={event?.eventCode}
            disabled={isSubmitting}
            id="event-code"
            maxLength={20}
            minLength={3}
            name="eventCode"
            pattern="[A-Za-z0-9-]{3,20}"
            required
            type="text"
          />
        </div>
        <div>
          <label
            className="mb-1 block text-sm font-medium"
            htmlFor="event-name"
          >
            Event name
          </label>
          <input
            className={inputClassName}
            defaultValue={event?.name}
            disabled={isSubmitting}
            id="event-name"
            maxLength={200}
            name="name"
            required
            type="text"
          />
        </div>
        <div>
          <label
            className="mb-1 block text-sm font-medium"
            htmlFor="event-venue"
          >
            Venue
          </label>
          <input
            className={inputClassName}
            defaultValue={event?.venue}
            disabled={isSubmitting}
            id="event-venue"
            maxLength={200}
            name="venue"
            required
            type="text"
          />
        </div>
        <div>
          <label
            className="mb-1 block text-sm font-medium"
            htmlFor="event-category"
          >
            Category
          </label>
          <select
            className={inputClassName}
            defaultValue={event?.category ?? "OTHER"}
            disabled={isSubmitting}
            id="event-category"
            name="category"
            required
          >
            {eventCategories.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label
            className="mb-1 block text-sm font-medium"
            htmlFor="event-starts-at"
          >
            Event start time
          </label>
          <input
            className={inputClassName}
            defaultValue={event ? toLocalDateTimeValue(event.startsAt) : ""}
            disabled={isSubmitting}
            id="event-starts-at"
            name="startsAt"
            required
            type="datetime-local"
          />
          <p className="mt-1 text-sm text-stone-600">
            Entered in your browser's local timezone.
          </p>
        </div>
        <div>
          <label
            className="mb-1 block text-sm font-medium"
            htmlFor="event-price"
          >
            Ticket price (INR)
          </label>
          <input
            className={inputClassName}
            defaultValue={event?.ticketPrice}
            disabled={isSubmitting}
            id="event-price"
            inputMode="decimal"
            maxLength={11}
            name="ticketPrice"
            pattern="(?:0|[1-9][0-9]{0,7})(?:\.[0-9]{1,2})?"
            required
            title="Enter an INR amount with up to two decimal places."
            type="text"
          />
        </div>
        {mode === "create" ? (
          <div>
            <label
              className="mb-1 block text-sm font-medium"
              htmlFor="event-available-tickets"
            >
              Available tickets
            </label>
            <input
              className={inputClassName}
              disabled={isSubmitting}
              id="event-available-tickets"
              max={MAX_POSTGRES_INTEGER}
              min={0}
              name="availableTickets"
              required
              step={1}
              type="number"
            />
          </div>
        ) : null}
        {displayedError ? (
          <p
            aria-live="assertive"
            className="text-sm text-red-800"
            role="alert"
          >
            {displayedError}
          </p>
        ) : null}
        <button
          className="rounded-md bg-emerald-900 px-4 py-2 font-medium text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 disabled:cursor-wait disabled:opacity-60"
          disabled={isSubmitting}
          type="submit"
        >
          {isSubmitting
            ? mode === "create"
              ? "Creating event..."
              : "Saving event..."
            : mode === "create"
              ? "Create event"
              : "Save event"}
        </button>
      </form>
    </section>
  );
}

const inputClassName =
  "w-full rounded-md border border-stone-300 bg-white px-3 py-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 disabled:cursor-wait disabled:opacity-60";

function readFormString(formData: FormData, name: string): string {
  const value = formData.get(name);
  if (typeof value !== "string") {
    throw new Error(`The event form is missing the ${name} field.`);
  }
  return value;
}

function toLocalDateTimeValue(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  const localDate = new Date(
    date.getTime() - date.getTimezoneOffset() * 60_000,
  );
  return localDate.toISOString().slice(0, 16);
}

function isEventCategory(value: string): value is EventCategory {
  return eventCategories.some((category) => category === value);
}

export default EventForm;
