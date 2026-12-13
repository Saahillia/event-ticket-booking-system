import { indiaDateTimeLocalToUtc } from '../india-time'

export function toDateRangeQuery(
  startDate: string,
  endDate: string,
): { startDate?: string; endDate?: string } {
  const result: { startDate?: string; endDate?: string } = {}

  if (startDate) {
    result.startDate = localDateBoundary(startDate, false).toISOString()
  }
  if (endDate) {
    result.endDate = localDateBoundary(endDate, true).toISOString()
  }

  return result
}

function localDateBoundary(value: string, endOfDay: boolean): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) {
    throw new Error('Enter a valid calendar date.')
  }

  const [, year, month, day] = match
  const parsed = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)))
  if (
    parsed.getUTCFullYear() !== Number(year) ||
    parsed.getUTCMonth() !== Number(month) - 1 ||
    parsed.getUTCDate() !== Number(day)
  ) {
    throw new Error('Enter a valid calendar date.')
  }

  const start = new Date(indiaDateTimeLocalToUtc(`${value}T00:00`))
  return endOfDay ? new Date(start.getTime() + 86_400_000 - 1) : start
}
