import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { getBookingHistoryRateLimitConfig } from './bookings-rate-limit.config.js';
import { BookingsService } from './bookings.service.js';
import { BookingPaginationQueryDto } from './dto/booking-pagination-query.dto.js';

@Controller('bookings')
@UseGuards(JwtAuthGuard, RolesGuard, ThrottlerGuard)
@Roles(Role.ATTENDEE)
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Get('me')
  @Throttle({
    default: {
      limit: () => getBookingHistoryRateLimitConfig().limit,
      ttl: () => getBookingHistoryRateLimitConfig().ttlMs,
    },
  })
  listMine(
    @CurrentUser('sub') userId: string,
    @Query() query: BookingPaginationQueryDto,
  ) {
    return this.bookingsService.listMine(userId, query);
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  cancel(
    @Param('id', new ParseUUIDPipe()) bookingId: string,
    @CurrentUser('sub') userId: string,
  ) {
    return this.bookingsService.cancel(bookingId, userId);
  }
}
