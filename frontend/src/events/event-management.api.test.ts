import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  addManagedEventSeats,
  archiveManagedEvent,
  createManagedEvent,
  updateManagedEvent,
} from './event-management.api'

const event = {
  id: 'event-1',
  eventCode: 'MUSIC-1',
  name: 'Live music',
  venue: 'Hall',
  category: 'CONCERT',
  startsAt: '2030-01-01T18:00:00.000Z',
  ticketPrice: '19.99',
  availableTickets: 10,
}

afterEach(() => vi.unstubAllGlobals())

describe('event management API', () => {
  it('sends admin event creation with the bearer token and exact DTO', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      Response.json({ ...event, internalSecret: 'private', createdBy: 'admin-2' }),
    )
    vi.stubGlobal('fetch', fetchMock)

    const result = await createManagedEvent(
      {
        eventCode: event.eventCode,
        name: event.name,
        venue: event.venue,
        category: 'CONCERT',
        startsAt: event.startsAt,
        ticketPrice: '19.99',
        availableTickets: 10,
      },
      'admin-token',
    )

    expect(result).toMatchObject({ id: 'event-1', name: 'Live music' })
    expect(result).not.toHaveProperty('internalSecret')
    expect(result).not.toHaveProperty('createdBy')
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/events',
      expect.objectContaining({
        method: 'POST',
        headers: {
          Authorization: 'Bearer admin-token',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          eventCode: 'MUSIC-1',
          name: 'Live music',
          venue: 'Hall',
          category: 'CONCERT',
          startsAt: '2030-01-01T18:00:00.000Z',
          ticketPrice: '19.99',
          availableTickets: 10,
        }),
      }),
    )
  })

  it('adds inventory using the documented seats body', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      Response.json({ id: 'event-1', availableTickets: 12, added: 2 }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await addManagedEventSeats('event-1', 2, 'admin-token')

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/events/event-1/add-seats',
      expect.objectContaining({ method: 'POST', body: JSON.stringify({ seats: 2 }) }),
    )
  })

  it('updates an event using PUT and the allowlisted form fields', async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json(event))
    vi.stubGlobal('fetch', fetchMock)

    await updateManagedEvent(
      'event-1',
      {
        eventCode: 'MUSIC-1',
        name: 'Live music',
        venue: 'Hall',
        category: 'CONCERT',
        startsAt: '2030-01-01T18:00:00.000Z',
        ticketPrice: '19.99',
      },
      'admin-token',
    )

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/events/event-1',
      expect.objectContaining({ method: 'PUT' }),
    )
  })

  it('archives by DELETE and rejects invalid inventory without a request', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      Response.json({ id: 'event-1', message: 'Event archived successfully.' }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await archiveManagedEvent('event-1', 'admin-token')
    await expect(addManagedEventSeats('event-1', 0, 'admin-token')).rejects.toThrow()

    expect(fetchMock).toHaveBeenCalledOnce()
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/events/event-1',
      expect.objectContaining({ method: 'DELETE' }),
    )
  })

  it('surfaces server authorization failures without retrying a mutation', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      Response.json({ message: 'Forbidden' }, { status: 403 }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await expect(archiveManagedEvent('event-1', 'attendee-token')).rejects.toThrow('Forbidden')
    expect(fetchMock).toHaveBeenCalledOnce()
  })
})
