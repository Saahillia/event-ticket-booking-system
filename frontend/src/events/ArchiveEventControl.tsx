import { useState } from "react";

interface ArchiveEventControlProps {
  eventName: string;
  onArchive: () => void;
  isArchiving?: boolean;
  error?: string;
}

function ArchiveEventControl({
  eventName,
  onArchive,
  isArchiving = false,
  error,
}: ArchiveEventControlProps) {
  const [isConfirming, setIsConfirming] = useState(false);

  return (
    <section aria-label={`Archive ${eventName}`}>
      {isConfirming ? (
        <div className="space-y-3">
          <p className="font-medium">Archive {eventName}?</p>
          <p className="text-sm text-stone-600">
            This event will leave upcoming listings and cannot be booked or edited. Its event and booking records will remain saved; this is not permanent deletion.
          </p>
          <div className="flex gap-3">
            <button
              className="rounded-md bg-red-800 px-3 py-2 text-sm font-medium text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-800 disabled:cursor-wait disabled:opacity-60"
              disabled={isArchiving}
              onClick={onArchive}
              type="button"
            >
              {isArchiving ? "Archiving..." : "Confirm archive"}
            </button>
            <button
              className="rounded-md border border-stone-300 px-3 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 disabled:opacity-60"
              disabled={isArchiving}
              onClick={() => setIsConfirming(false)}
              type="button"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <button
          className="rounded-md border border-red-800 px-3 py-2 text-sm font-medium text-red-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-800 disabled:cursor-wait disabled:opacity-60"
          disabled={isArchiving}
          onClick={() => setIsConfirming(true)}
          type="button"
        >
          Archive event
        </button>
      )}
      {error ? (
        <p
          aria-live="assertive"
          className="mt-2 text-sm text-red-800"
          role="alert"
        >
          {error}
        </p>
      ) : null}
    </section>
  );
}

export default ArchiveEventControl;
