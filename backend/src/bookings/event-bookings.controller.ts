import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { BookTicketsDto } from './dto/book-tickets.dto.js';
import { getBookingRateLimitConfig } from './bookings-rate-limit.config.js';
import { BookingsService } from './bookings.service.js';

@Controller('events')
@UseGuards(JwtAuthGuard, RolesGuard, ThrottlerGuard)
@Roles(Role.ATTENDEE)
@Throttle({
  default: {
    limit: () => getBookingRateLimitConfig().limit,
    ttl: () => getBookingRateLimitConfig().ttlMs,
  },
})
export class EventBookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Post(':id/book')
  book(
    @Param('id', new ParseUUIDPipe()) eventId: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: BookTicketsDto,
  ) {
    return this.bookingsService.book(eventId, userId, dto);
  }
}
