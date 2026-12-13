import { IsInt, Max, Min } from 'class-validator';
import { EventFieldsDto } from './event-fields.dto.js';

const MAX_POSTGRES_INTEGER = 2_147_483_647;

export class CreateEventDto extends EventFieldsDto {
  @IsInt()
  @Min(0)
  @Max(MAX_POSTGRES_INTEGER)
  availableTickets!: number;
}
