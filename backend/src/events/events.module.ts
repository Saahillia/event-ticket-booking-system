import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthModule } from '../auth/auth.module.js';
import { EventsController } from './events.controller.js';
import { getEventRateLimitConfig } from './events-rate-limit.config.js';
import { PublicEventsController } from './public-events.controller.js';
import { EventsService } from './events.service.js';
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
        const { limit, ttlMs } = getEventRateLimitConfig();
        return {
          throttlers: [{ limit, ttl: ttlMs }],
          errorMessage: 'Too many requests. Please try again later.',
          storage: createRateLimitStorage(prisma),
          getTracker: getRateLimitTracker,
        };
      },
    }),
  ],
  controllers: [EventsController, PublicEventsController],
  providers: [EventsService],
})
export class EventsModule {}
