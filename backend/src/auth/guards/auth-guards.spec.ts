import { ExecutionContext, UnauthorizedException, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { RolesGuard } from './roles.guard.js';
import { Role } from '@prisma/client';

describe('Auth Guards', () => {
  describe('JwtAuthGuard', () => {
    let guard: JwtAuthGuard;
    let mockJwtService: { verifyAsync: ReturnType<typeof vi.fn> };

    beforeEach(() => {
      mockJwtService = { verifyAsync: vi.fn() };
      guard = new JwtAuthGuard(mockJwtService as unknown as JwtService);
    });

    it('throws UnauthorizedException when authorization header is missing', async () => {
      const mockContext = {
        switchToHttp: () => ({
          getRequest: () => ({ headers: {} }),
        }),
      } as unknown as ExecutionContext;

      await expect(guard.canActivate(mockContext)).rejects.toThrow(UnauthorizedException);
    });

    it('throws UnauthorizedException when authorization header does not start with Bearer', async () => {
      const mockContext = {
        switchToHttp: () => ({
          getRequest: () => ({ headers: { authorization: 'Basic xyz' } }),
        }),
      } as unknown as ExecutionContext;

      await expect(guard.canActivate(mockContext)).rejects.toThrow(UnauthorizedException);
    });

    it('attaches payload to request and returns true when token is valid', async () => {
      const payload = { sub: 'user-id-1', email: 'user@example.com', role: Role.ATTENDEE };
      mockJwtService.verifyAsync.mockResolvedValue(payload);

      const requestObj: Record<string, unknown> = {
        headers: { authorization: 'Bearer valid.jwt.token' },
      };
      const mockContext = {
        switchToHttp: () => ({
          getRequest: () => requestObj,
        }),
      } as unknown as ExecutionContext;

      const result = await guard.canActivate(mockContext);

      expect(result).toBe(true);
      expect(requestObj['user']).toEqual(payload);
    });

    it('rejects a token with an unexpected audience', async () => {
      const secret = 'x'.repeat(32);
      const signingService = new JwtService({
        secret,
        signOptions: {
          audience: 'another-client',
          expiresIn: '1h',
          issuer: 'event-ticket-booking-api',
        },
      });
      const verifyingService = new JwtService({
        secret,
        verifyOptions: {
          algorithms: ['HS256'],
          audience: 'event-ticket-booking-client',
          issuer: 'event-ticket-booking-api',
        },
      });
      const token = await signingService.signAsync({
        sub: 'user-id-1',
        email: 'user@example.com',
        role: Role.ATTENDEE,
      });
      const requestObj = {
        headers: { authorization: `Bearer ${token}` },
      };
      const mockContext = {
        switchToHttp: () => ({
          getRequest: () => requestObj,
        }),
      } as unknown as ExecutionContext;
      guard = new JwtAuthGuard(verifyingService);

      await expect(guard.canActivate(mockContext)).rejects.toThrow(UnauthorizedException);
    });

    it('rejects an expired token', async () => {
      const secret = 'x'.repeat(32);
      const signingService = new JwtService({
        secret,
        signOptions: {
          audience: 'event-ticket-booking-client',
          expiresIn: '-1s',
          issuer: 'event-ticket-booking-api',
        },
      });
      const verifyingService = new JwtService({
        secret,
        verifyOptions: {
          algorithms: ['HS256'],
          audience: 'event-ticket-booking-client',
          issuer: 'event-ticket-booking-api',
        },
      });
      const token = await signingService.signAsync({
        sub: 'user-id-1',
        email: 'user@example.com',
        role: Role.ATTENDEE,
      });
      const mockContext = {
        switchToHttp: () => ({
          getRequest: () => ({
            headers: { authorization: `Bearer ${token}` },
          }),
        }),
      } as unknown as ExecutionContext;
      guard = new JwtAuthGuard(verifyingService);

      await expect(guard.canActivate(mockContext)).rejects.toThrow(UnauthorizedException);
    });

    it('rejects a tampered token', async () => {
      const secret = 'x'.repeat(32);
      const signingService = new JwtService({
        secret,
        signOptions: {
          audience: 'event-ticket-booking-client',
          expiresIn: '1h',
          issuer: 'event-ticket-booking-api',
        },
      });
      const verifyingService = new JwtService({
        secret,
        verifyOptions: {
          algorithms: ['HS256'],
          audience: 'event-ticket-booking-client',
          issuer: 'event-ticket-booking-api',
        },
      });
      const token = await signingService.signAsync({
        sub: 'user-id-1',
        email: 'user@example.com',
        role: Role.ATTENDEE,
      });
      const tamperedToken = `${token}x`;
      const mockContext = {
        switchToHttp: () => ({
          getRequest: () => ({
            headers: { authorization: `Bearer ${tamperedToken}` },
          }),
        }),
      } as unknown as ExecutionContext;
      guard = new JwtAuthGuard(verifyingService);

      await expect(guard.canActivate(mockContext)).rejects.toThrow(UnauthorizedException);
    });

    it('rejects a verified token with an invalid claim shape', async () => {
      mockJwtService.verifyAsync.mockResolvedValue({
        sub: '',
        email: 'user@example.com',
        role: 'OWNER',
      });
      const mockContext = {
        switchToHttp: () => ({
          getRequest: () => ({
            headers: { authorization: 'Bearer signed.token' },
          }),
        }),
      } as unknown as ExecutionContext;

      await expect(guard.canActivate(mockContext)).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('RolesGuard', () => {
    let guard: RolesGuard;
    let mockReflector: { getAllAndOverride: ReturnType<typeof vi.fn> };

    beforeEach(() => {
      mockReflector = { getAllAndOverride: vi.fn() };
      guard = new RolesGuard(mockReflector as unknown as Reflector);
    });

    it('allows access if no roles are required', () => {
      mockReflector.getAllAndOverride.mockReturnValue(undefined);

      const mockContext = {
        getHandler: vi.fn(),
        getClass: vi.fn(),
        switchToHttp: () => ({
          getRequest: () => ({ user: { role: Role.ATTENDEE } }),
        }),
      } as unknown as ExecutionContext;

      expect(guard.canActivate(mockContext)).toBe(true);
    });

    it('allows access if user has the required ADMIN role', () => {
      mockReflector.getAllAndOverride.mockReturnValue([Role.ADMIN]);

      const mockContext = {
        getHandler: vi.fn(),
        getClass: vi.fn(),
        switchToHttp: () => ({
          getRequest: () => ({ user: { role: Role.ADMIN } }),
        }),
      } as unknown as ExecutionContext;

      expect(guard.canActivate(mockContext)).toBe(true);
    });

    it('throws ForbiddenException if user has ATTENDEE role when ADMIN is required', () => {
      mockReflector.getAllAndOverride.mockReturnValue([Role.ADMIN]);

      const mockContext = {
        getHandler: vi.fn(),
        getClass: vi.fn(),
        switchToHttp: () => ({
          getRequest: () => ({ user: { role: Role.ATTENDEE } }),
        }),
      } as unknown as ExecutionContext;

      expect(() => guard.canActivate(mockContext)).toThrow(ForbiddenException);
    });

    it('throws UnauthorizedException when a required role has no authenticated user', () => {
      mockReflector.getAllAndOverride.mockReturnValue([Role.ADMIN]);

      const mockContext = {
        getHandler: vi.fn(),
        getClass: vi.fn(),
        switchToHttp: () => ({
          getRequest: () => ({}),
        }),
      } as unknown as ExecutionContext;

      expect(() => guard.canActivate(mockContext)).toThrow(UnauthorizedException);
    });
  });
});
