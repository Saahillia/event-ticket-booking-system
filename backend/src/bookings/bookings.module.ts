import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthModule } from '../auth/auth.module.js';
import { getBookingRateLimitConfig } from './bookings-rate-limit.config.js';
import { BookingsService } from './bookings.service.js';
import { BookingsController } from './bookings.controller.js';
import { EventBookingsController } from './event-bookings.controller.js';

@Module({
  imports: [
    AuthModule,
    ThrottlerModule.forRootAsync({
      useFactory: () => {
        const { limit, ttlMs } = getBookingRateLimitConfig();
        return {
          throttlers: [{ limit, ttl: ttlMs }],
          errorMessage: 'Too many booking requests. Please try again later.',
        };
      },
    }),
  ],
  controllers: [EventBookingsController, BookingsController],
  providers: [BookingsService],
})
export class BookingsModule {}
