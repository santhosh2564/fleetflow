import { Prisma } from '@prisma/client';
import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { env } from '../config/index.js';
import { AppError, sendError } from '../utils/index.js';
import { formatZodIssues } from './validate.js';

interface BodyParserError extends Error {
  status?: number;
  statusCode?: number;
  type?: string;
}

function isMalformedJsonError(err: unknown): err is SyntaxError & BodyParserError {
  return (
    err instanceof SyntaxError &&
    typeof err === 'object' &&
    err !== null &&
    'body' in err &&
    ((err as BodyParserError).status === 400 || (err as BodyParserError).statusCode === 400)
  );
}

function isPayloadTooLargeError(err: unknown): err is BodyParserError {
  if (typeof err !== 'object' || err === null) {
    return false;
  }
  const parserErr = err as BodyParserError;
  return parserErr.type === 'entity.too.large' || parserErr.status === 413;
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction): void {
  if (res.headersSent) {
    return;
  }

  const requestId = req.requestId;

  if (err instanceof AppError) {
    sendError(res, err.statusCode, err.code, err.message, err.details, requestId);
    return;
  }

  if (err instanceof ZodError) {
    sendError(
      res,
      400,
      'VALIDATION_ERROR',
      'Request validation failed.',
      formatZodIssues(err),
      requestId,
    );
    return;
  }

  if (isMalformedJsonError(err)) {
    sendError(res, 400, 'INVALID_JSON', 'Malformed JSON request body.', undefined, requestId);
    return;
  }

  if (isPayloadTooLargeError(err)) {
    sendError(
      res,
      413,
      'PAYLOAD_TOO_LARGE',
      'Request payload exceeds the allowed size limit.',
      undefined,
      requestId,
    );
    return;
  }

  if (
    err instanceof Prisma.PrismaClientKnownRequestError &&
    (err.code === 'P2024' || err.code === 'P2028')
  ) {
    if (!env.isTest) {
      console.error(
        `[${new Date().toISOString()}] Transient Prisma error ${err.code} (reqId=${requestId})`,
      );
    }
    sendError(
      res,
      503,
      'DATABASE_UNAVAILABLE',
      'Database is temporarily busy. Please try again.',
      undefined,
      requestId,
    );
    return;
  }

  if (!env.isTest) {
    console.error(`[${new Date().toISOString()}] Unhandled error (reqId=${requestId}):`, err);
  }

  const message =
    env.isDevelopment && err instanceof Error
      ? err.message
      : 'An unexpected internal server error occurred.';

  sendError(res, 500, 'INTERNAL_SERVER_ERROR', message, undefined, requestId);
}
