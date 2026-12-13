import {
  BadRequestException,
  ConflictException,
  InternalServerErrorException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Category, Prisma, type Event } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateEventDto } from './dto/create-event.dto.js';
import { EventPaginationQueryDto } from './dto/event-pagination-query.dto.js';
import { SearchEventsQueryDto } from './dto/search-events-query.dto.js';
import { UpdateEventDto } from './dto/update-event.dto.js';

const MAX_POSTGRES_INTEGER = 2_147_483_647;

export interface EventResponseDto {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: Category;
  startsAt: string;
  ticketPrice: string;
  availableTickets: number;
}

export interface ArchiveEventResponseDto {
  id: string;
  message: string;
}

export interface AddSeatsResponseDto {
  id: string;
  availableTickets: number;
  added: number;
}

export interface EventPageResponseDto {
  data: EventResponseDto[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface ArchivedEventResponseDto extends EventResponseDto {
  archivedAt: string;
}

export interface ArchivedEventPageResponseDto {
  data: ArchivedEventResponseDto[];
  meta: EventPageResponseDto['meta'];
}

interface EventSearchFilters {
  name?: { contains: string; mode: 'insensitive' };
  venue?: { contains: string; mode: 'insensitive' };
  category?: Category;
  startsAt?: { gte?: Date; lte?: Date };
  ticketPrice?: {
    gte?: Prisma.Decimal;
    lte?: Prisma.Decimal;
  };
}

@Injectable()
export class EventsService {
  constructor(private readonly prisma: PrismaService) {}

  async listUpcoming(
    query: EventPaginationQueryDto,
  ): Promise<EventPageResponseDto> {
    return this.findUpcomingPage(query, {});
  }

  async searchUpcoming(
    query: SearchEventsQueryDto,
  ): Promise<EventPageResponseDto> {
    if (
      query.startDate &&
      query.endDate &&
      new Date(query.startDate) > new Date(query.endDate)
    ) {
      throw new BadRequestException(
        'startDate must be earlier than or equal to endDate.',
      );
    }

    if (
      query.minPrice &&
      query.maxPrice &&
      new Prisma.Decimal(query.minPrice).greaterThan(
        new Prisma.Decimal(query.maxPrice),
      )
    ) {
      throw new BadRequestException(
        'minPrice must be less than or equal to maxPrice.',
      );
    }

    const where: EventSearchFilters = {};
    if (query.name) {
      where.name = { contains: query.name, mode: 'insensitive' };
    }
    if (query.venue) {
      where.venue = { contains: query.venue, mode: 'insensitive' };
    }
    if (query.category) {
      where.category = query.category;
    }

    const startsAt: NonNullable<EventSearchFilters['startsAt']> = {};
    if (query.startDate) {
      startsAt.gte = new Date(query.startDate);
    }
    if (query.endDate) {
      startsAt.lte = new Date(query.endDate);
    }
    if (Object.keys(startsAt).length > 0) {
      where.startsAt = startsAt;
    }

    const ticketPrice: NonNullable<EventSearchFilters['ticketPrice']> = {};
    if (query.minPrice) {
      ticketPrice.gte = new Prisma.Decimal(query.minPrice);
    }
    if (query.maxPrice) {
      ticketPrice.lte = new Prisma.Decimal(query.maxPrice);
    }
    if (Object.keys(ticketPrice).length > 0) {
      where.ticketPrice = ticketPrice;
    }

    return this.findUpcomingPage(query, where);
  }

  async listArchived(
    query: EventPaginationQueryDto,
  ): Promise<ArchivedEventPageResponseDto> {
    const where: Prisma.EventWhereInput = { isArchived: true };
    const [events, total] = await Promise.all([
      this.prisma.event.findMany({
        where,
        orderBy: [{ archivedAt: 'desc' }, { id: 'asc' }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.event.count({ where }),
    ]);

    return {
      data: events.map(toArchivedEventResponse),
      meta: {
        total,
        page: query.page,
        limit: query.limit,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  async create(dto: CreateEventDto): Promise<EventResponseDto> {
    const startsAt = new Date(dto.startsAt);
    if (startsAt.getTime() <= Date.now()) {
      throw new BadRequestException('Event start time must be in the future.');
    }

    try {
      const event = await this.prisma.event.create({
        data: {
          eventCode: dto.eventCode,
          name: dto.name,
          venue: dto.venue,
          category: dto.category,
          startsAt,
          ticketPrice: new Prisma.Decimal(dto.ticketPrice),
          availableTickets: dto.availableTickets,
        },
      });
      return toEventResponse(event);
    } catch (error) {
      if (isUniqueConstraintViolation(error)) {
        throw new ConflictException(
          `An event with code '${dto.eventCode}' already exists.`,
        );
      }
      throw error;
    }
  }

  async update(id: string, dto: UpdateEventDto): Promise<EventResponseDto> {
    const existing = await this.findById(id);
    if (existing.isArchived) {
      throw new BadRequestException('Archived events cannot be updated.');
    }

    try {
      const result = await this.prisma.event.updateMany({
        where: { id, isArchived: false },
        data: {
          eventCode: dto.eventCode,
          name: dto.name,
          venue: dto.venue,
          category: dto.category,
          startsAt: new Date(dto.startsAt),
          ticketPrice: new Prisma.Decimal(dto.ticketPrice),
        },
      });

      if (result.count === 0) {
        const current = await this.findById(id);
        if (current.isArchived) {
          throw new BadRequestException('Archived events cannot be updated.');
        }
        throw new ConflictException(
          'Event changed while the update was applied.',
        );
      }

      return toEventResponse(await this.findById(id));
    } catch (error) {
      if (isUniqueConstraintViolation(error)) {
        throw new ConflictException(
          `An event with code '${dto.eventCode}' already exists.`,
        );
      }
      throw error;
    }
  }

  async archive(id: string): Promise<ArchiveEventResponseDto> {
    const result = await this.prisma.event.updateMany({
      where: { id, isArchived: false },
      data: { isArchived: true, archivedAt: new Date() },
    });

    if (result.count === 0) {
      const existing = await this.findById(id);
      if (!existing.isArchived) {
        throw new ConflictException(
          'Event changed while it was being archived.',
        );
      }
    }

    return {
      id,
      message: 'Event archived successfully.',
    };
  }

  async addSeats(id: string, seats: number): Promise<AddSeatsResponseDto> {
    const now = new Date();
    const result = await this.prisma.event.updateMany({
      where: {
        id,
        isArchived: false,
        startsAt: { gt: now },
        availableTickets: { lte: MAX_POSTGRES_INTEGER - seats },
      },
      data: { availableTickets: { increment: seats } },
    });

    if (result.count === 0) {
      const existing = await this.findById(id);
      if (existing.isArchived) {
        throw new BadRequestException(
          'Inventory cannot be added to an archived event.',
        );
      }
      if (existing.startsAt <= now) {
        throw new BadRequestException(
          'Inventory cannot be added after an event starts.',
        );
      }
      throw new BadRequestException(
        'The resulting inventory exceeds the supported maximum.',
      );
    }

    const event = await this.findById(id);
    return {
      id,
      availableTickets: event.availableTickets,
      added: seats,
    };
  }

  private async findById(id: string): Promise<Event> {
    const event = await this.prisma.event.findUnique({ where: { id } });
    if (!event) {
      throw new NotFoundException('Event not found.');
    }
    return event;
  }

  private async findUpcomingPage(
    query: EventPaginationQueryDto,
    filters: EventSearchFilters,
  ): Promise<EventPageResponseDto> {
    const where: Prisma.EventWhereInput = {
      ...filters,
      isArchived: false,
      startsAt: {
        ...filters.startsAt,
        gt: new Date(),
      },
    };
    const [events, total] = await Promise.all([
      this.prisma.event.findMany({
        where,
        orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.event.count({ where }),
    ]);

    return {
      data: events.map(toEventResponse),
      meta: {
        total,
        page: query.page,
        limit: query.limit,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }
}

function toEventResponse(event: Event): EventResponseDto {
  return {
    id: event.id,
    eventCode: event.eventCode,
    name: event.name,
    venue: event.venue,
    category: event.category,
    startsAt: event.startsAt.toISOString(),
    ticketPrice: event.ticketPrice.toFixed(2),
    availableTickets: event.availableTickets,
  };
}

function toArchivedEventResponse(event: Event): ArchivedEventResponseDto {
  if (!event.archivedAt) {
    throw new InternalServerErrorException(
      'Archived event is missing its archive timestamp.',
    );
  }

  return {
    ...toEventResponse(event),
    archivedAt: event.archivedAt.toISOString(),
  };
}

function isUniqueConstraintViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 'P2002'
  );
}
