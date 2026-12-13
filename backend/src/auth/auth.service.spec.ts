import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AuthService } from './auth.service.js';
import { UsersService } from '../users/users.service.js';
import { PASSWORD_HASHER } from './password-hasher.js';
import { Prisma, Role } from '@prisma/client';

describe('AuthService', () => {
  let authService: AuthService;
  let mockUsersService: {
    findByEmail: ReturnType<typeof vi.fn>;
    createAttendee: ReturnType<typeof vi.fn>;
  };
  let mockJwtService: {
    signAsync: ReturnType<typeof vi.fn>;
  };
  let mockPasswordHasher: {
    hash: ReturnType<typeof vi.fn>;
    verify: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    mockUsersService = {
      findByEmail: vi.fn(),
      createAttendee: vi.fn(),
    };
    mockJwtService = {
      signAsync: vi.fn(),
    };
    mockPasswordHasher = {
      hash: vi.fn(),
      verify: vi.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: UsersService,
          useValue: mockUsersService,
        },
        {
          provide: JwtService,
          useValue: mockJwtService,
        },
        {
          provide: PASSWORD_HASHER,
          useValue: mockPasswordHasher,
        },
      ],
    }).compile();

    authService = module.get<AuthService>(AuthService);
  });

  describe('register', () => {
    it('successfully registers an attendee and returns token', async () => {
      mockUsersService.findByEmail.mockResolvedValue(null);
      mockPasswordHasher.hash.mockResolvedValue('hashed_pw');
      mockUsersService.createAttendee.mockResolvedValue({
        id: 'user-uuid-1',
        email: 'newuser@example.com',
        passwordHash: 'hashed_pw',
        role: Role.ATTENDEE,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      mockJwtService.signAsync.mockResolvedValue('mocked.jwt.token');

      const result = await authService.register({
        email: 'newuser@example.com',
        password: 'Password123!',
      });

      expect(mockUsersService.findByEmail).toHaveBeenCalledWith('newuser@example.com');
      expect(mockPasswordHasher.hash).toHaveBeenCalledWith('Password123!');
      expect(mockUsersService.createAttendee).toHaveBeenCalledWith(
        'newuser@example.com',
        'hashed_pw',
      );
      expect(result).toEqual({
        user: {
          id: 'user-uuid-1',
          email: 'newuser@example.com',
          role: Role.ATTENDEE,
        },
        accessToken: 'mocked.jwt.token',
      });
    });

    it('rejects registration with ConflictException if email exists', async () => {
      mockUsersService.findByEmail.mockResolvedValue({
        id: 'existing-id',
        email: 'existing@example.com',
      });

      await expect(
        authService.register({
          email: 'existing@example.com',
          password: 'Password123!',
        }),
      ).rejects.toThrow(ConflictException);

      expect(mockUsersService.createAttendee).not.toHaveBeenCalled();
    });

    it('maps a concurrent unique-email conflict to ConflictException', async () => {
      mockUsersService.findByEmail.mockResolvedValue(null);
      mockPasswordHasher.hash.mockResolvedValue('hashed_pw');
      mockUsersService.createAttendee.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
          code: 'P2002',
          clientVersion: '7.10.1',
        }),
      );

      await expect(
        authService.register({
          email: 'newuser@example.com',
          password: 'Password123!',
        }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('login', () => {
    it('successfully logs in with valid credentials and returns token', async () => {
      mockUsersService.findByEmail.mockResolvedValue({
        id: 'user-uuid-1',
        email: 'user@example.com',
        passwordHash: 'hashed_pw',
        role: Role.ATTENDEE,
      });
      mockPasswordHasher.verify.mockResolvedValue(true);
      mockJwtService.signAsync.mockResolvedValue('mocked.jwt.token');

      const result = await authService.login({
        email: 'user@example.com',
        password: 'Password123!',
      });

      expect(result).toEqual({
        user: {
          id: 'user-uuid-1',
          email: 'user@example.com',
          role: Role.ATTENDEE,
        },
        accessToken: 'mocked.jwt.token',
      });
    });

    it('throws UnauthorizedException if user is not found', async () => {
      mockUsersService.findByEmail.mockResolvedValue(null);
      mockPasswordHasher.hash.mockResolvedValue('dummy-hash');
      mockPasswordHasher.verify.mockResolvedValue(false);

      await expect(
        authService.login({
          email: 'notfound@example.com',
          password: 'Password123!',
        }),
      ).rejects.toThrow(UnauthorizedException);
      expect(mockPasswordHasher.verify).toHaveBeenCalledWith('dummy-hash', 'Password123!');
    });

    it('returns the same generic response for unknown users and wrong passwords', async () => {
      mockUsersService.findByEmail.mockResolvedValue(null);
      mockPasswordHasher.hash.mockResolvedValue('dummy-hash');
      mockPasswordHasher.verify.mockResolvedValue(false);

      let unknownEmailError: UnauthorizedException | undefined;
      try {
        await authService.login({
          email: 'unknown@example.com',
          password: 'Password123!',
        });
      } catch (error) {
        unknownEmailError = error as UnauthorizedException;
      }

      mockUsersService.findByEmail.mockResolvedValue({
        id: 'user-uuid-1',
        email: 'user@example.com',
        passwordHash: 'stored-hash',
        role: Role.ATTENDEE,
      });
      mockPasswordHasher.verify.mockResolvedValue(false);

      await expect(
        authService.login({
          email: 'user@example.com',
          password: 'Password123!',
        }),
      ).rejects.toMatchObject({
        status: unknownEmailError?.getStatus(),
        response: unknownEmailError?.getResponse(),
      });
    });

    it('throws UnauthorizedException if password does not match', async () => {
      mockUsersService.findByEmail.mockResolvedValue({
        id: 'user-uuid-1',
        email: 'user@example.com',
        passwordHash: 'hashed_pw',
        role: Role.ATTENDEE,
      });
      mockPasswordHasher.verify.mockResolvedValue(false);

      await expect(
        authService.login({
          email: 'user@example.com',
          password: 'WrongPassword!',
        }),
      ).rejects.toThrow(UnauthorizedException);
    });
  });
});
