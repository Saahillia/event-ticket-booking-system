import { IsEmail, IsString, MinLength, MaxLength } from 'class-validator';

export class LoginDto {
  @IsEmail({}, { message: 'Must be a valid email address.' })
  @MaxLength(254)
  email!: string;

  @IsString()
  @MinLength(1, { message: 'Password cannot be empty.' })
  @MaxLength(128)
  password!: string;
}
