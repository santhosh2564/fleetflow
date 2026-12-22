import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/index.js';

export function requestLogger(req: Request, res: Response, next: NextFunction): void {
  if (env.isTest) {
    next();
    return;
  }

  const startNs = process.hrtime.bigint();

  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - startNs) / 1_000_000;
    const status = res.statusCode;
    const path = req.originalUrl || req.url;

    if (env.isDevelopment) {
      console.log(
        `[${new Date().toISOString()}] ${req.method} ${path} ${status} - ${durationMs.toFixed(1)}ms (reqId=${req.requestId})`,
      );
      return;
    }

    console.log(
      JSON.stringify({
        timestamp: new Date().toISOString(),
        level: status >= 500 ? 'error' : status >= 400 ? 'warn' : 'info',
        requestId: req.requestId,
        method: req.method,
        path,
        status,
        durationMs: Number(durationMs.toFixed(1)),
      }),
    );
  });

  next();
}
