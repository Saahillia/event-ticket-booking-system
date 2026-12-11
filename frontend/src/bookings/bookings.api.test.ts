import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BookingApiError, bookTickets } from "./bookings.api";

const receipt = {
  id: "e3b0c442-98fc-1c14-9afb-4c8996fb9242",
  eventId: "0df006d6-fcf9-4ee2-bb8a-df596791ffb3",
  eventName: "Test Concert",
  ticketCount: 2,
  unitPriceAtBooking: "19.99",
  totalPrice: "39.98",
  status: "CONFIRMED",
  bookedAt: "2026-12-11T12:00:00.000Z",
};

describe("bookTickets", () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    fetchMock.mockReset();
  });

  it("sends an allowlisted request with the explicit bearer token", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify(receipt), {
        status: 201,
        headers: { "Content-Type": "application/json" },
      }),
    );

    await expect(
      bookTickets(
        "0df006d6-fcf9-4ee2-bb8a-df596791ffb3",
        2,
        "test-access-token",
      ),
    ).resolves.toEqual(receipt);

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/events/0df006d6-fcf9-4ee2-bb8a-df596791ffb3/book",
      {
        method: "POST",
        headers: {
          Authorization: "Bearer test-access-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ tickets: 2 }),
      },
    );
  });

  it("preserves safe conflict messages and status codes", async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          statusCode: 409,
          message: "Not enough tickets are available.",
          error: "Conflict",
        }),
        { status: 409, headers: { "Content-Type": "application/json" } },
      ),
    );

    await expect(
      bookTickets(
        "0df006d6-fcf9-4ee2-bb8a-df596791ffb3",
        2,
        "test-access-token",
      ),
    ).rejects.toMatchObject({
      message: "Not enough tickets are available.",
      statusCode: 409,
    } satisfies Partial<BookingApiError>);
  });

  it("rejects a successful response with an invalid receipt shape", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ id: "not-a-receipt" }), {
        status: 201,
        headers: { "Content-Type": "application/json" },
      }),
    );

    await expect(
      bookTickets(
        "0df006d6-fcf9-4ee2-bb8a-df596791ffb3",
        2,
        "test-access-token",
      ),
    ).rejects.toThrow("booking service returned an invalid response");
  });
});
