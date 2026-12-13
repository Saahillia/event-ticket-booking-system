import { Transform } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { Category } from '@prisma/client';
import { EventPaginationQueryDto } from './event-pagination-query.dto.js';

const ISO_TIMESTAMP_WITH_OFFSET =
  /T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/i;
const DECIMAL_10_2 = /^(?:0|[1-9]\d{0,7})(?:\.\d{1,2})?$/;

export class SearchEventsQueryDto extends EventPaginationQueryDto {
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name?: string;

  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  venue?: string;

  @IsOptional()
  @IsEnum(Category)
  category?: Category;

  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(ISO_TIMESTAMP_WITH_OFFSET)
  startDate?: string;

  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(ISO_TIMESTAMP_WITH_OFFSET)
  endDate?: string;

  @IsOptional()
  @IsString()
  @Matches(DECIMAL_10_2)
  minPrice?: string;

  @IsOptional()
  @IsString()
  @Matches(DECIMAL_10_2)
  maxPrice?: string;
}
