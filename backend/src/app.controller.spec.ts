import { Test, TestingModule } from '@nestjs/testing';
import { HttpStatus } from '@nestjs/common';
import type { Response } from 'express';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { PrismaService } from './prisma/prisma.service.js';

describe('AppController', () => {
  let appController: AppController;
  let mockPrismaService: {
    isHealthy: ReturnType<typeof vi.fn>;
    isSchemaReady: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    mockPrismaService = {
      isHealthy: vi.fn(),
      isSchemaReady: vi.fn(),
    };

    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [
        AppService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  describe('health (liveness)', () => {
    it('reports that the API process is running', () => {
      expect(appController.getHealth()).toEqual({
        status: 'ok',
        service: 'event-booking-api',
      });
    });
  });

  describe('health/ready (readiness)', () => {
    it('returns ok and connected when database is healthy', async () => {
      mockPrismaService.isHealthy.mockResolvedValue(true);
      mockPrismaService.isSchemaReady.mockResolvedValue(true);
      const mockStatus = vi.fn();
      const mockResponse = {
        status: mockStatus,
      } as unknown as Response;

      const result = await appController.getReadiness(mockResponse);

      expect(result).toEqual({
        status: 'ok',
        database: 'connected',
        schema: 'ready',
      });
      expect(mockStatus).not.toHaveBeenCalled();
    });

    it('returns degraded and disconnected with 503 when database is unhealthy', async () => {
      mockPrismaService.isHealthy.mockResolvedValue(false);
      const mockStatus = vi.fn();
      const mockResponse = {
        status: mockStatus,
      } as unknown as Response;

      const result = await appController.getReadiness(mockResponse);

      expect(result).toEqual({
        status: 'degraded',
        database: 'disconnected',
        schema: 'unknown',
      });
      expect(mockStatus.mock.calls).toContainEqual([
        HttpStatus.SERVICE_UNAVAILABLE,
      ]);
    });

    it('returns degraded with 503 when the application schema is missing', async () => {
      mockPrismaService.isHealthy.mockResolvedValue(true);
      mockPrismaService.isSchemaReady.mockResolvedValue(false);
      const mockStatus = vi.fn();
      const mockResponse = {
        status: mockStatus,
      } as unknown as Response;

      const result = await appController.getReadiness(mockResponse);

      expect(result).toEqual({
        status: 'degraded',
        database: 'connected',
        schema: 'missing',
      });
      expect(mockStatus.mock.calls).toContainEqual([
        HttpStatus.SERVICE_UNAVAILABLE,
      ]);
    });
  });
});
