import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router";
import type { EventSummary } from "../events/events.api";
import { BookingApiError, bookTickets } from "./bookings.api";
import BookTicketsForm from "./BookTicketsForm";

vi.mock("./bookings.api", () => ({
  bookTickets: vi.fn(),
  BookingApiError: class BookingApiError extends Error {
    readonly statusCode: number;

    constructor(message: string, statusCode: number) {
      super(message);
      this.statusCode = statusCode;
    }
  },
}));

const event: EventSummary = {
  id: "0df006d6-fcf9-4ee2-bb8a-df596791ffb3",
  eventCode: "TEST-1",
  name: "Test Concert",
  venue: "Test Hall",
  category: "CONCERT",
  startsAt: new Date(Date.now() + 60 * 60_000).toISOString(),
  ticketPrice: "19.99",
  availableTickets: 5,
};
const MAX_TIMEOUT_MS = 2_147_483_647;

const receipt = {
  id: "e3b0c442-98fc-1c14-9afb-4c8996fb9242",
  eventId: event.id,
  eventName: event.name,
  ticketCount: 2,
  unitPriceAtBooking: "19.99",
  totalPrice: "39.98",
  status: "CONFIRMED" as const,
  bookedAt: "2026-12-11T12:00:00.000Z",
};

const mockBookTickets = vi.mocked(bookTickets);

describe("BookTicketsForm", () => {
  beforeEach(() => {
    mockBookTickets.mockReset();
  });

  it("previews exact INR totals and shows a confirmed receipt", async () => {
    const user = userEvent.setup();
    const onBooked = vi.fn();
    mockBookTickets.mockResolvedValue(receipt);
    render(
      <MemoryRouter>
        <BookTicketsForm
          accessToken="test-access-token"
          event={event}
          onBooked={onBooked}
        />
      </MemoryRouter>,
    );

    const countInput = screen.getByRole("spinbutton", {
      name: "Number of tickets",
    });
    await waitFor(() => expect(countInput).toBeEnabled());
    await user.clear(countInput);
    await user.type(countInput, "2");

    expect(screen.getByText("Total: ₹39.98")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Reserve tickets" }));

    expect(mockBookTickets).toHaveBeenCalledWith(
      event.id,
      2,
      "test-access-token",
    );
    expect(onBooked).not.toHaveBeenCalled();
    const confirmation = await screen.findByRole("dialog", {
      name: "Booking confirmed",
    });
    expect(confirmation).toHaveTextContent(event.name);
    expect(confirmation).toHaveTextContent("e3b0c442-98fc-1c14-9afb-4c8996fb9242");
    expect(confirmation).toHaveTextContent("₹39.98");
    expect(
      within(confirmation).getByRole("link", { name: "View my bookings" }),
    ).toHaveAttribute("href", "/my-bookings");
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(onBooked).toHaveBeenCalledWith(receipt);
  });

  it("keeps the selected count and allows retry after an inventory conflict", async () => {
    const user = userEvent.setup();
    mockBookTickets.mockRejectedValue(
      new BookingApiError("Not enough tickets are available.", 409),
    );
    render(<BookTicketsForm accessToken="test-access-token" event={event} />);

    const countInput = screen.getByRole("spinbutton", {
      name: "Number of tickets",
    });
    await waitFor(() => expect(countInput).toBeEnabled());
    await user.clear(countInput);
    await user.type(countInput, "2");
    await user.click(screen.getByRole("button", { name: "Reserve tickets" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Not enough tickets are available.",
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(countInput).toHaveValue(2);
    expect(
      screen.getByRole("button", { name: "Reserve tickets" }),
    ).toBeEnabled();
  });

  it.each([
    ["sold out", { availableTickets: 0 }, "Tickets are sold out."],
    [
      "already started",
      { startsAt: "2020-01-01T12:00:00.000Z" },
      "This event has already started.",
    ],
  ])(
    "disables booking for an event that is %s",
    async (_state, overrides, message) => {
      render(
        <BookTicketsForm
          accessToken="test-access-token"
          event={{ ...event, ...overrides }}
        />,
      );

      expect(await screen.findByText(message)).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Reserve tickets" }),
      ).toBeDisabled();
    },
  );

  it("keeps a far-future event bookable beyond the browser timer limit", async () => {
    const farFutureEvent = {
      ...event,
      startsAt: new Date(Date.now() + 25 * 24 * 60 * 60 * 1000).toISOString(),
    };

    render(
      <BookTicketsForm accessToken="test-access-token" event={farFutureEvent} />,
    );

    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Reserve tickets" }),
      ).toBeEnabled(),
    );
    expect(
      screen.queryByText("This event has already started."),
    ).not.toBeInTheDocument();
  });

  it("validates ticket counts before calling the API", async () => {
    const user = userEvent.setup();
    render(<BookTicketsForm accessToken="test-access-token" event={event} />);

    const countInput = screen.getByRole("spinbutton", {
      name: "Number of tickets",
    });
    await waitFor(() => expect(countInput).toBeEnabled());
    fireEvent.change(countInput, { target: { value: "0" } });
    await user.click(screen.getByRole("button", { name: "Reserve tickets" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Choose a whole number between 1 and 5.",
    );
    expect(mockBookTickets).not.toHaveBeenCalled();
  });

  it("keeps far-future events bookable while rescheduling bounded start checks", async () => {
    vi.useFakeTimers();
    const now = new Date("2026-01-01T00:00:00.000Z");
    vi.setSystemTime(now);
    const timeoutSpy = vi.spyOn(window, "setTimeout");

    try {
      render(
        <BookTicketsForm
          accessToken="test-access-token"
          event={{
            ...event,
            startsAt: new Date(
              now.getTime() + MAX_TIMEOUT_MS + 60_000,
            ).toISOString(),
          }}
        />,
      );

      await act(async () => {
        await vi.advanceTimersByTimeAsync(MAX_TIMEOUT_MS + 1);
      });

      expect(
        screen.getByRole("button", { name: "Reserve tickets" }),
      ).toBeEnabled();
      expect(
        timeoutSpy.mock.calls.every(([, delay]) => Number(delay) <= MAX_TIMEOUT_MS),
      ).toBe(true);
    } finally {
      timeoutSpy.mockRestore();
      vi.useRealTimers();
    }
  });
});
