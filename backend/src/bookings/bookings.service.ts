import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BookingStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import type { BookTicketsDto } from './dto/book-tickets.dto.js';
import type { BookingPaginationQueryDto } from './dto/booking-pagination-query.dto.js';

const MAX_BOOKING_TOTAL = new Prisma.Decimal('99999999.99');
const MAX_POSTGRES_INTEGER = 2_147_483_647;

export interface BookingReceiptDto {
  id: string;
  eventId: string;
  eventName: string;
  ticketCount: number;
  unitPriceAtBooking: string;
  totalPrice: string;
  status: BookingStatus;
  bookedAt: string;
}

export interface BookingHistoryItemDto {
  id: string;
  eventId: string;
  eventName: string;
  eventStartsAt: string;
  venue: string;
  ticketCount: number;
  unitPriceAtBooking: string;
  totalPrice: string;
  status: BookingStatus;
  bookedAt: string;
  cancelledAt: string | null;
}

export interface BookingHistoryPageDto {
  data: BookingHistoryItemDto[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface BookingCancellationDto {
  id: string;
  status: 'CANCELLED';
  cancelledAt: string;
  message: string;
}

@Injectable()
export class BookingsService {
  constructor(private readonly prisma: PrismaService) {}

  async listMine(
    userId: string,
    query: BookingPaginationQueryDto,
  ): Promise<BookingHistoryPageDto> {
    const where: Prisma.BookingWhereInput = { userId };
    const skip = (query.page - 1) * query.limit;

    return this.prisma.$transaction(
      async (transaction) => {
        const [total, bookings] = await Promise.all([
          transaction.booking.count({ where }),
          transaction.booking.findMany({
            where,
            orderBy: [{ bookedAt: 'desc' }, { id: 'desc' }],
            skip,
            take: query.limit,
            select: {
              id: true,
              eventId: true,
              ticketCount: true,
              unitPriceAtBooking: true,
              totalPrice: true,
              status: true,
              bookedAt: true,
              cancelledAt: true,
              event: {
                select: {
                  name: true,
                  startsAt: true,
                  venue: true,
                },
              },
            },
          }),
        ]);

        return {
          data: bookings.map((booking) => ({
            id: booking.id,
            eventId: booking.eventId,
            eventName: booking.event.name,
            eventStartsAt: booking.event.startsAt.toISOString(),
            venue: booking.event.venue,
            ticketCount: booking.ticketCount,
            unitPriceAtBooking: booking.unitPriceAtBooking.toFixed(2),
            totalPrice: booking.totalPrice.toFixed(2),
            status: booking.status,
            bookedAt: booking.bookedAt.toISOString(),
            cancelledAt: booking.cancelledAt?.toISOString() ?? null,
          })),
          meta: {
            total,
            page: query.page,
            limit: query.limit,
            totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
          },
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }

  async cancel(
    bookingId: string,
    userId: string,
  ): Promise<BookingCancellationDto> {
    return this.prisma.$transaction(async (transaction) => {
      const booking = await transaction.booking.findFirst({
        where: { id: bookingId, userId },
        select: {
          id: true,
          eventId: true,
          ticketCount: true,
          status: true,
          event: { select: { startsAt: true } },
        },
      });

      if (!booking) {
        throw new NotFoundException('Booking not found.');
      }
      if (booking.status === BookingStatus.CANCELLED) {
        throw new BadRequestException('Booking has already been cancelled.');
      }

      const cancelledAt = new Date();
      if (booking.event.startsAt <= cancelledAt) {
        throw new BadRequestException(
          'Cannot cancel a booking after the event has started.',
        );
      }

      const transition = await transaction.booking.updateMany({
        where: {
          id: booking.id,
          userId,
          status: BookingStatus.CONFIRMED,
        },
        data: {
          status: BookingStatus.CANCELLED,
          cancelledAt,
        },
      });

      if (transition.count !== 1) {
        const current = await transaction.booking.findFirst({
          where: { id: bookingId, userId },
          select: { status: true },
        });
        if (!current) {
          throw new NotFoundException('Booking not found.');
        }
        if (current.status === BookingStatus.CANCELLED) {
          throw new BadRequestException(
            'Booking has already been cancelled.',
          );
        }
        throw new ConflictException('Booking could not be cancelled.');
      }

      const inventoryCheckTime = new Date();
      const restoration = await transaction.event.updateMany({
        where: {
          id: booking.eventId,
          startsAt: { gt: inventoryCheckTime },
          availableTickets: {
            lte: MAX_POSTGRES_INTEGER - booking.ticketCount,
          },
        },
        data: {
          availableTickets: { increment: booking.ticketCount },
        },
      });

      if (restoration.count !== 1) {
        const event = await transaction.event.findUnique({
          where: { id: booking.eventId },
          select: { startsAt: true },
        });
        if (!event) {
          throw new NotFoundException('Booking not found.');
        }
        if (event.startsAt <= inventoryCheckTime) {
          throw new BadRequestException(
            'Cannot cancel a booking after the event has started.',
          );
        }
        throw new ConflictException(
          'Ticket inventory cannot be restored beyond the supported maximum.',
        );
      }

      return {
        id: booking.id,
        status: BookingStatus.CANCELLED,
        cancelledAt: cancelledAt.toISOString(),
        message:
          'Booking successfully cancelled. Tickets returned to inventory.',
      };
    });
  }

  async book(
    eventId: string,
    userId: string,
    dto: BookTicketsDto,
  ): Promise<BookingReceiptDto> {
    return this.prisma.$transaction(async (transaction) => {
      const now = new Date();
      const [event] = await transaction.event.updateManyAndReturn({
        where: {
          id: eventId,
          isArchived: false,
          startsAt: { gt: now },
          availableTickets: { gte: dto.tickets },
        },
        data: { availableTickets: { decrement: dto.tickets } },
        select: {
          id: true,
          name: true,
          startsAt: true,
          isArchived: true,
          ticketPrice: true,
        },
      });

      if (!event) {
        const current = await transaction.event.findUnique({
          where: { id: eventId },
          select: { isArchived: true, startsAt: true },
        });

        if (!current || current.isArchived) {
          throw new NotFoundException('Event not found.');
        }
        if (current.startsAt <= now) {
          throw new BadRequestException('Event has already started.');
        }
        throw new ConflictException('Not enough tickets are available.');
      }

      const totalPrice = event.ticketPrice.mul(dto.tickets);
      if (totalPrice.greaterThan(MAX_BOOKING_TOTAL)) {
        throw new BadRequestException(
          'The booking total exceeds the supported maximum.',
        );
      }

      const booking = await transaction.booking.create({
        data: {
          userId,
          eventId,
          ticketCount: dto.tickets,
          unitPriceAtBooking: event.ticketPrice,
          totalPrice,
        },
        select: {
          id: true,
          eventId: true,
          ticketCount: true,
          unitPriceAtBooking: true,
          totalPrice: true,
          status: true,
          bookedAt: true,
        },
      });

      return {
        id: booking.id,
        eventId: booking.eventId,
        eventName: event.name,
        ticketCount: booking.ticketCount,
        unitPriceAtBooking: booking.unitPriceAtBooking.toFixed(2),
        totalPrice: booking.totalPrice.toFixed(2),
        status: booking.status,
        bookedAt: booking.bookedAt.toISOString(),
      };
    });
  }
}
