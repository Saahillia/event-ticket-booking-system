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

  const [, yearText, monthText, dayText] = match
  const year = Number(yearText)
  const month = Number(monthText)
  const day = Number(dayText)
  const date = new Date(year, month - 1, day)

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    throw new Error('Enter a valid calendar date.')
  }

  if (endOfDay) {
    date.setDate(date.getDate() + 1)
    date.setMilliseconds(date.getMilliseconds() - 1)
  }

  return date
}
