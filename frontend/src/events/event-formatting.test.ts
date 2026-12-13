import { describe, expect, it } from 'vitest'
import { formatTicketPrice } from './event-formatting'

describe('formatTicketPrice', () => {
  it('formats INR grouping without converting decimal strings to binary floats', () => {
    expect(formatTicketPrice('12345678.91')).toBe('₹1,23,45,678.91')
    expect(formatTicketPrice('0.5')).toBe('₹0.50')
  })
})
