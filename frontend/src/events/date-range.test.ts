import { describe, expect, it } from 'vitest'
import { toDateRangeQuery } from './date-range'

describe('toDateRangeQuery', () => {
  it('converts whole India-time days to inclusive UTC boundaries', () => {
    expect(toDateRangeQuery('2026-12-15', '2026-12-15')).toEqual({
      startDate: '2026-12-14T18:30:00.000Z',
      endDate: '2026-12-15T18:29:59.999Z',
    })
  })

  it('rejects invalid calendar dates', () => {
    expect(() => toDateRangeQuery('2026-02-31', '')).toThrow(
      'Enter a valid calendar date.',
    )
  })
})
