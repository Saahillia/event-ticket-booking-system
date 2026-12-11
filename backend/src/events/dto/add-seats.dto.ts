import { IsInt, Max, Min } from 'class-validator';

const MAX_POSTGRES_INTEGER = 2_147_483_647;

export class AddSeatsDto {
  @IsInt()
  @Min(1)
  @Max(MAX_POSTGRES_INTEGER)
  seats!: number;
}
