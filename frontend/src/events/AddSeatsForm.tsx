import type { FormEvent } from "react";
import { useState } from "react";

interface AddSeatsFormProps {
  onSubmit: (seats: number) => void;
  isSubmitting?: boolean;
  error?: string;
}

const MAX_POSTGRES_INTEGER = 2_147_483_647;

function AddSeatsForm({
  onSubmit,
  isSubmitting = false,
  error,
}: AddSeatsFormProps) {
  const [validationError, setValidationError] = useState<string>();

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = new FormData(event.currentTarget).get("seats");
    const seats = typeof value === "string" ? Number(value) : Number.NaN;

    if (
      !Number.isSafeInteger(seats) ||
      seats < 1 ||
      seats > MAX_POSTGRES_INTEGER
    ) {
      setValidationError("Enter a whole number between 1 and 2147483647.");
      return;
    }

    setValidationError(undefined);
    onSubmit(seats);
  };

  return (
    <section aria-labelledby="add-seats-title" className="w-full max-w-md">
      <h2 className="mb-4 text-xl font-semibold" id="add-seats-title">
        Add event inventory
      </h2>
      <form
        aria-busy={isSubmitting}
        className="space-y-4"
        onSubmit={handleSubmit}
      >
        <div>
          <label className="mb-1 block text-sm font-medium" htmlFor="add-seats">
            Seats to add
          </label>
          <input
            className={inputClassName}
            disabled={isSubmitting}
            id="add-seats"
            max={MAX_POSTGRES_INTEGER}
            min={1}
            name="seats"
            required
            step={1}
            type="number"
          />
        </div>
        {(validationError ?? error) ? (
          <p
            aria-live="assertive"
            className="text-sm text-red-800"
            role="alert"
          >
            {validationError ?? error}
          </p>
        ) : null}
        <button
          className="rounded-md bg-emerald-900 px-4 py-2 font-medium text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 disabled:cursor-wait disabled:opacity-60"
          disabled={isSubmitting}
          type="submit"
        >
          {isSubmitting ? "Adding seats..." : "Add seats"}
        </button>
      </form>
    </section>
  );
}

const inputClassName =
  "w-full rounded-md border border-stone-300 bg-white px-3 py-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 disabled:cursor-wait disabled:opacity-60";

export default AddSeatsForm;
