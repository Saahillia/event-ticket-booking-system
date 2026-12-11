export interface SafeUserDto {
  id: string;
  email: string;
  role: 'ATTENDEE' | 'ADMIN';
}

export interface AuthResponseDto {
  user: SafeUserDto;
  accessToken: string;
}
