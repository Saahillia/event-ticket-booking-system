import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

export const MAX_BOOKING_PAGE_NUMBER = 10_000;
export const MAX_BOOKING_PAGE_SIZE = 50;

export class BookingPaginationQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_BOOKING_PAGE_NUMBER)
  page = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_BOOKING_PAGE_SIZE)
  limit = 20;
}
