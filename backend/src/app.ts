import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { env } from './config/index.js';
import {
  errorHandler,
  type LoginRateLimitOptions,
  notFoundHandler,
  requestIdMiddleware,
  requestLogger,
} from './middleware/index.js';
import { adminRouter } from './modules/admin/index.js';
import { createAuthRouter } from './modules/auth/index.js';
import { healthRouter } from './modules/health/index.js';
import { ridesRouter } from './modules/rides/index.js';
import { ForbiddenError } from './utils/index.js';

export interface CreateAppOptions {
  loginRateLimit?: LoginRateLimitOptions;
}

export function createApp(options: CreateAppOptions = {}): Express {
  const app = express();

  app.disable('x-powered-by');
  if (env.trustProxy) {
    app.set('trust proxy', 1);
  }

  app.use(helmet());
  app.use(requestIdMiddleware);
  app.use(requestLogger);

  app.use(
    cors({
      origin(requestOrigin, callback) {
        if (!requestOrigin || env.corsOrigins.includes(requestOrigin)) {
          callback(null, true);
          return;
        }
        callback(new ForbiddenError('Origin is not allowed by CORS.', 'CORS_ORIGIN_DENIED'));
      },
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key', 'X-Request-Id'],
      exposedHeaders: ['X-Request-Id', 'RateLimit', 'RateLimit-Policy', 'Retry-After'],
    }),
  );

  app.use(express.json({ limit: env.jsonBodyLimit }));
  app.use(express.urlencoded({ extended: false, limit: env.jsonBodyLimit }));

  app.use('/api/health', healthRouter);
  app.use('/api/auth', createAuthRouter({ loginRateLimit: options.loginRateLimit }));
  app.use('/api/rides', ridesRouter);
  app.use('/api/admin', adminRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
