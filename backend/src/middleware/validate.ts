import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { type ZodError, type ZodType } from 'zod';
import { type ApiErrorDetail, BadRequestError } from '../utils/index.js';

export interface RequestValidationSchemas {
  body?: ZodType;
  params?: ZodType;
  query?: ZodType;
}

export function formatZodIssues(error: ZodError, source?: string): ApiErrorDetail[] {
  return error.issues.map((issue) => {
    const fieldPath = issue.path.map(String).join('.');
    const fullPath = source && fieldPath ? `${source}.${fieldPath}` : fieldPath || source;
    return {
      path: fullPath,
      message: issue.message,
    };
  });
}

/**
 * Validates request body, params, and query with Zod schemas.
 * Parsed results are stored on `req.validated` (and `req.body` is updated when present)
 * to stay compatible with Express 5, where `req.query` is a read-only getter.
 */
export function validateRequest(schemas: RequestValidationSchemas): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const details: ApiErrorDetail[] = [];
    const validated: NonNullable<Request['validated']> = {};

    if (schemas.body) {
      const result = schemas.body.safeParse(req.body);
      if (!result.success) {
        details.push(...formatZodIssues(result.error, 'body'));
      } else {
        validated.body = result.data;
        req.body = result.data;
      }
    }

    if (schemas.params) {
      const result = schemas.params.safeParse(req.params);
      if (!result.success) {
        details.push(...formatZodIssues(result.error, 'params'));
      } else {
        validated.params = result.data;
      }
    }

    if (schemas.query) {
      const result = schemas.query.safeParse(req.query);
      if (!result.success) {
        details.push(...formatZodIssues(result.error, 'query'));
      } else {
        validated.query = result.data;
      }
    }

    if (details.length > 0) {
      next(new BadRequestError('Request validation failed.', 'VALIDATION_ERROR', details));
      return;
    }

    req.validated = validated;
    next();
  };
}
