import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthModule } from '../auth/auth.module.js';
import { getBookingRateLimitConfig } from './bookings-rate-limit.config.js';
import { BookingsService } from './bookings.service.js';
import { BookingsController } from './bookings.controller.js';
import { EventBookingsController } from './event-bookings.controller.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  createRateLimitStorage,
  getRateLimitTracker,
} from '../http/rate-limit-storage.js';

@Module({
  imports: [
    AuthModule,
    ThrottlerModule.forRootAsync({
      imports: [PrismaModule],
      inject: [PrismaService],
      useFactory: (prisma: PrismaService) => {
        const { limit, ttlMs } = getBookingRateLimitConfig();
        return {
          throttlers: [{ limit, ttl: ttlMs }],
          errorMessage: 'Too many booking requests. Please try again later.',
          storage: createRateLimitStorage(prisma),
          getTracker: getRateLimitTracker,
        };
      },
    }),
  ],
  controllers: [EventBookingsController, BookingsController],
  providers: [BookingsService],
})
export class BookingsModule {}
