import { UserRole } from '@prisma/client';
import { Router } from 'express';
import { authenticate, authorize, noStore, validateRequest } from '../../middleware/index.js';
import { getAdminMetricsHandler, listAdminUsersHandler } from './admin.controller.js';
import { adminMetricsQuerySchema, adminUsersQuerySchema } from './admin.validators.js';

const adminRouter = Router();

adminRouter.use(noStore, authenticate, authorize(UserRole.ADMIN));

adminRouter.get(
  '/metrics',
  validateRequest({ query: adminMetricsQuerySchema }),
  getAdminMetricsHandler,
);

adminRouter.get('/users', validateRequest({ query: adminUsersQuerySchema }), listAdminUsersHandler);

export { adminRouter };
