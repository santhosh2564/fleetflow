import type { NextFunction, Request, Response } from 'express';

/**
 * Prevents browsers and intermediary caches from storing authenticated API payloads.
 */
export function noStore(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Pragma', 'no-cache');
  next();
}
