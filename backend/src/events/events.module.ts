import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthModule } from '../auth/auth.module.js';
import { EventsController } from './events.controller.js';
import { getEventRateLimitConfig } from './events-rate-limit.config.js';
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
  controllers: [EventsController],
  providers: [EventsService],
})
export class EventsModule {}
