const MAX_POSTGRES_INTEGER = 2_147_483_647;
const MAX_BOOKING_TOTAL_MINOR = 9_999_999_999n;
const TICKET_PRICE_PATTERN = /^(?:0|[1-9]\d{0,7})(?:\.\d{1,2})?$/;

export function getMaximumBookableTickets(
  unitPrice: string,
  availableTickets: number,
): number {
  const unitPriceMinor = toMinorUnits(unitPrice);
  if (
    unitPriceMinor === undefined ||
    !Number.isSafeInteger(availableTickets) ||
    availableTickets < 1
  ) {
    return 0;
  }

  const maximumByTotal =
    unitPriceMinor === 0n
      ? MAX_POSTGRES_INTEGER
      : Number(MAX_BOOKING_TOTAL_MINOR / unitPriceMinor);

  return Math.min(availableTickets, MAX_POSTGRES_INTEGER, maximumByTotal);
}

export function calculateBookingTotal(
  unitPrice: string,
  ticketCount: number,
): string | undefined {
  const unitPriceMinor = toMinorUnits(unitPrice);
  if (
    unitPriceMinor === undefined ||
    !Number.isSafeInteger(ticketCount) ||
    ticketCount < 1 ||
    ticketCount > MAX_POSTGRES_INTEGER
  ) {
    return undefined;
  }

  const totalMinor = unitPriceMinor * BigInt(ticketCount);
  if (totalMinor > MAX_BOOKING_TOTAL_MINOR) {
    return undefined;
  }

  return `${totalMinor / 100n}.${(totalMinor % 100n)
    .toString()
    .padStart(2, "0")}`;
}

function toMinorUnits(price: string): bigint | undefined {
  if (!TICKET_PRICE_PATTERN.test(price)) {
    return undefined;
  }

  const [rupees, paise = ""] = price.split(".");
  return BigInt(rupees) * 100n + BigInt(paise.padEnd(2, "0"));
}
