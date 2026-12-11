import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BookingStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import type { BookTicketsDto } from './dto/book-tickets.dto.js';

const MAX_BOOKING_TOTAL = new Prisma.Decimal('99999999.99');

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

@Injectable()
export class BookingsService {
  constructor(private readonly prisma: PrismaService) {}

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
