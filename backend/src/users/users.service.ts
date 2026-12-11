import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { Role } from '@prisma/client';

export interface UserRecord {
  id: string;
  email: string;
  passwordHash: string;
  role: Role;
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  async findByEmail(email: string): Promise<UserRecord | null> {
    const normalized = this.normalizeEmail(email);
    return this.prisma.user.findUnique({
      where: { email: normalized },
    });
  }

  async findById(id: string): Promise<UserRecord | null> {
    return this.prisma.user.findUnique({
      where: { id },
    });
  }

  async createAttendee(email: string, passwordHash: string): Promise<UserRecord> {
    const normalized = this.normalizeEmail(email);
    return this.prisma.user.create({
      data: {
        email: normalized,
        passwordHash,
        role: Role.ATTENDEE,
      },
    });
  }
}
