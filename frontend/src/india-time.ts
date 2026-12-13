export const INDIA_TIME_ZONE = 'Asia/Kolkata'
const INDIA_OFFSET = '+05:30'

const eventDateFormatter = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
  timeStyle: 'short',
  hourCycle: 'h23',
  timeZone: INDIA_TIME_ZONE,
})

const dateTimePartsFormatter = new Intl.DateTimeFormat('en-GB', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: INDIA_TIME_ZONE,
})

export function formatIndiaDateTime(value: string | Date): string {
  const instant = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(instant.getTime())) {
    throw new Error('Enter a valid date and time.')
  }
  return eventDateFormatter.format(instant)
}

export function toIndiaDateTimeLocalValue(instantValue: string): string {
  const instant = new Date(instantValue)
  if (Number.isNaN(instant.getTime())) {
    throw new Error('Enter a valid date and time.')
  }

  const parts = Object.fromEntries(
    dateTimePartsFormatter
      .formatToParts(instant)
      .filter((part) => part.type !== 'literal')
      .map(({ type, value }) => [type, value]),
  )

  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`
}

export function indiaDateTimeLocalToUtc(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) {
    throw new Error('Enter a valid India Standard Time date and time.')
  }

  const instant = new Date(`${value}:00${INDIA_OFFSET}`)
  if (
    Number.isNaN(instant.getTime()) ||
    toIndiaDateTimeLocalValue(instant.toISOString()) !== value
  ) {
    throw new Error('Enter a valid India Standard Time date and time.')
  }

  return instant.toISOString()
}
