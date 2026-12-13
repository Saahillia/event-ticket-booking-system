import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerModule } from '@nestjs/throttler';
import { UsersModule } from '../users/users.module.js';
import { AuthService } from './auth.service.js';
import { AuthController } from './auth.controller.js';
import { Argon2PasswordHasher, PASSWORD_HASHER } from './password-hasher.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { RolesGuard } from './guards/roles.guard.js';
import { createJwtOptions } from './jwt-config.js';
import { getAuthRateLimitConfig } from './auth-rate-limit.config.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  createRateLimitStorage,
  getRateLimitTracker,
} from '../http/rate-limit-storage.js';

@Module({
  imports: [
    UsersModule,
    ThrottlerModule.forRootAsync({
      imports: [PrismaModule],
      inject: [PrismaService],
      useFactory: (prisma: PrismaService) => {
        const { register } = getAuthRateLimitConfig();
        return {
          throttlers: [{ limit: register.limit, ttl: register.ttlMs }],
          errorMessage: 'Too many requests. Please try again later.',
          storage: createRateLimitStorage(prisma),
          getTracker: getRateLimitTracker,
        };
      },
    }),
    JwtModule.registerAsync({
      global: true,
      useFactory: () => createJwtOptions(process.env.JWT_SECRET),
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    Argon2PasswordHasher,
    {
      provide: PASSWORD_HASHER,
      useClass: Argon2PasswordHasher,
    },
    JwtAuthGuard,
    RolesGuard,
  ],
  exports: [AuthService, JwtAuthGuard, RolesGuard],
})
export class AuthModule {}
