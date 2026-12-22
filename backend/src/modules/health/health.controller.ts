import type { Request, Response } from 'express';
import { verifyDatabaseConnection } from '../../config/index.js';
import { AppError, sendSuccess } from '../../utils/index.js';

export async function getHealth(_req: Request, res: Response): Promise<void> {
  try {
    await verifyDatabaseConnection();
  } catch {
    throw new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is unavailable.');
  }

  sendSuccess(res, {
    message: 'FleetFlow API is running',
  });
}
