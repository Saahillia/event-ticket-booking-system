import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { EventPaginationQueryDto } from './dto/event-pagination-query.dto.js';
import { SearchEventsQueryDto } from './dto/search-events-query.dto.js';
import { getPublicEventRateLimitConfig } from './events-rate-limit.config.js';
import { EventsService } from './events.service.js';

@Controller('events')
@UseGuards(ThrottlerGuard)
@Throttle({
  default: {
    limit: () => getPublicEventRateLimitConfig().limit,
    ttl: () => getPublicEventRateLimitConfig().ttlMs,
  },
})
export class PublicEventsController {
  constructor(private readonly eventsService: EventsService) {}

  @Get()
  list(@Query() query: EventPaginationQueryDto) {
    return this.eventsService.listUpcoming(query);
  }

  @Get('search')
  search(@Query() query: SearchEventsQueryDto) {
    return this.eventsService.searchUpcoming(query);
  }
}
