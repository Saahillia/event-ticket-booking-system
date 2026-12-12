import {
  Catch,
  HttpException,
  Logger,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { REQUEST_ID_HEADER } from './request-context.middleware.js';

const DATABASE_CONNECTION_CODES = new Set([
  'EAI_AGAIN',
  'ECONNREFUSED',
  'ECONNRESET',
  'ENOTFOUND',
  'ETIMEDOUT',
  'P1001',
  'P1002',
  'P1017',
]);

function getSafeErrorDetails(exception: unknown) {
  if (typeof exception !== 'object' || exception === null) {
    return { errorCategory: 'unknown', errorCode: 'unknown' };
  }

  const descriptor = Object.getOwnPropertyDescriptor(exception, 'code');
  const code =
    descriptor && 'value' in descriptor && typeof descriptor.value === 'string'
      ? descriptor.value
      : undefined;

  if (code && DATABASE_CONNECTION_CODES.has(code)) {
    return { errorCategory: 'database_connection', errorCode: code };
  }
  return { errorCategory: 'unknown', errorCode: 'unknown' };
}

@Catch()
export class SafeExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(SafeExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();
    const requestId =
      response.locals.requestId ?? 'request-context-unavailable';

    if (response.headersSent) return;

    const statusCode =
      exception instanceof HttpException ? exception.getStatus() : 500;

    if (statusCode >= 500) {
      this.logger.error(
        JSON.stringify({
          requestId,
          method: request.method,
          path: request.path,
          statusCode,
          ...getSafeErrorDetails(exception),
        }),
      );
      response.status(statusCode).json({
        statusCode,
        message: 'Internal server error',
      });
      return;
    }

    const exceptionResponse =
      exception instanceof HttpException ? exception.getResponse() : undefined;
    const responseBody =
      typeof exceptionResponse === 'string'
        ? { statusCode, message: exceptionResponse }
        : exceptionResponse;

    response.status(statusCode).json(responseBody);

    if (!response.getHeader(REQUEST_ID_HEADER)) {
      response.setHeader(REQUEST_ID_HEADER, requestId);
    }
  }
}
