import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthModule } from '../auth/auth.module.js';
import { EventsController } from './events.controller.js';
import { getEventRateLimitConfig } from './events-rate-limit.config.js';
import { PublicEventsController } from './public-events.controller.js';
import { EventsService } from './events.service.js';

@Module({
  imports: [
    AuthModule,
    ThrottlerModule.forRootAsync({
      useFactory: () => {
        const { limit, ttlMs } = getEventRateLimitConfig();
        return {
          throttlers: [{ limit, ttl: ttlMs }],
          errorMessage: 'Too many requests. Please try again later.',
        };
      },
    }),
  ],
  controllers: [EventsController, PublicEventsController],
  providers: [EventsService],
})
export class EventsModule {}
