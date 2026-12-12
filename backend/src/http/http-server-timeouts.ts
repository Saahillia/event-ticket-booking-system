import type { Server } from 'node:http';

export const HTTP_SERVER_TIMEOUTS = {
  headers: 10_000,
  request: 30_000,
} as const;

export function configureHttpServerTimeouts(server: Server): void {
  server.headersTimeout = HTTP_SERVER_TIMEOUTS.headers;
  server.requestTimeout = HTTP_SERVER_TIMEOUTS.request;
}
