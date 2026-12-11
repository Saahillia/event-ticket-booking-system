import { describe, expect, it } from 'vitest'
import { toDateRangeQuery } from './date-range'

describe('toDateRangeQuery', () => {
  it('converts whole viewer-local days to inclusive ISO boundaries', () => {
    const expectedStart = new Date(2026, 11, 15).toISOString()
    const expectedEnd = new Date(2026, 11, 16, 0, 0, 0, -1).toISOString()

    expect(toDateRangeQuery('2026-12-15', '2026-12-15')).toEqual({
      startDate: expectedStart,
      endDate: expectedEnd,
    })
  })

  it('rejects invalid calendar dates', () => {
    expect(() => toDateRangeQuery('2026-02-31', '')).toThrow(
      'Enter a valid calendar date.',
    )
  })
})
