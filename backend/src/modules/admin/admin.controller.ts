import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/index.js';
import { adminService } from './admin.service.js';
import type { AdminMetricsQuery, AdminUsersQuery } from './admin.validators.js';

export async function getAdminMetricsHandler(req: Request, res: Response): Promise<void> {
  const query = (req.validated?.query ?? {}) as AdminMetricsQuery;
  const metrics = await adminService.getMetrics(query);

  sendSuccess(res, {
    statusCode: 200,
    data: metrics,
  });
}

export async function listAdminUsersHandler(req: Request, res: Response): Promise<void> {
  const query = (req.validated?.query ?? {}) as AdminUsersQuery;
  const result = await adminService.listUsers(query);

  sendSuccess(res, {
    statusCode: 200,
    data: result,
  });
}

export const adminController = {
  getAdminMetricsHandler,
  listAdminUsersHandler,
};
