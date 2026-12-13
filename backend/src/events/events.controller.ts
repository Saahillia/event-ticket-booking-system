import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { AddSeatsDto } from './dto/add-seats.dto.js';
import { EventPaginationQueryDto } from './dto/event-pagination-query.dto.js';
import { CreateEventDto } from './dto/create-event.dto.js';
import { UpdateEventDto } from './dto/update-event.dto.js';
import { getEventRateLimitConfig } from './events-rate-limit.config.js';
import { EventsService } from './events.service.js';

@Controller('events')
@UseGuards(JwtAuthGuard, RolesGuard, ThrottlerGuard)
@Roles(Role.ADMIN)
@Throttle({
  default: {
    limit: () => getEventRateLimitConfig().limit,
    ttl: () => getEventRateLimitConfig().ttlMs,
  },
})
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  @Get('archived')
  listArchived(@Query() query: EventPaginationQueryDto) {
    return this.eventsService.listArchived(query);
  }

  @Post()
  create(@Body() dto: CreateEventDto) {
    return this.eventsService.create(dto);
  }

  @Put(':id')
  update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateEventDto,
  ) {
    return this.eventsService.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  archive(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.eventsService.archive(id);
  }

  @Post(':id/add-seats')
  @HttpCode(HttpStatus.OK)
  addSeats(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: AddSeatsDto,
  ) {
    return this.eventsService.addSeats(id, dto.seats);
  }
}
