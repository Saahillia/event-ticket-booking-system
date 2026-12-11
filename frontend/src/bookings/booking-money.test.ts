import { describe, expect, it } from "vitest";
import {
  calculateBookingTotal,
  getMaximumBookableTickets,
} from "./booking-money";

describe("booking money calculations", () => {
  it("uses exact paise arithmetic for the displayed total", () => {
    expect(calculateBookingTotal("19.99", 2)).toBe("39.98");
    expect(calculateBookingTotal("0.01", 3)).toBe("0.03");
  });

  it("caps a booking at the DECIMAL(10,2) total maximum", () => {
    expect(getMaximumBookableTickets("60000000.00", 3)).toBe(1);
    expect(calculateBookingTotal("60000000.00", 2)).toBeUndefined();
  });

  it("bounds ticket counts by both inventory and the PostgreSQL integer range", () => {
    expect(getMaximumBookableTickets("0.00", 2_147_483_648)).toBe(
      2_147_483_647,
    );
    expect(getMaximumBookableTickets("not-a-price", 10)).toBe(0);
  });
});
