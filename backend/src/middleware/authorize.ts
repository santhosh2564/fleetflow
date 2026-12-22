import type { UserRole } from '@prisma/client';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { ForbiddenError, UnauthorizedError } from '../utils/index.js';

/**
 * Enforces explicit role-based access control using the trusted `req.user`
 * attached by `authenticate`. Fails closed when no roles are supplied.
 */
export function authorize(...allowedRoles: readonly UserRole[]): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new UnauthorizedError('Authentication required.', 'UNAUTHORIZED'));
      return;
    }

    if (allowedRoles.length === 0 || !allowedRoles.includes(req.user.role)) {
      next(new ForbiddenError('You do not have permission to access this resource.', 'FORBIDDEN'));
      return;
    }

    next();
  };
}
