import type { Request } from 'express';
import type { JwtPayload } from './auth.service.js';

export type AuthenticatedRequest = Request & {
  user?: JwtPayload;
};
