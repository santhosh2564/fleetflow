import { UserRole } from '@prisma/client';
import { Router } from 'express';
import { authenticate, authorize, noStore, validateRequest } from '../../middleware/index.js';
import {
  acceptRideHandler,
  cancelRideHandler,
  createRideHandler,
  getRideByIdHandler,
  listRidesHandler,
  updateRideStatusHandler,
} from './rides.controller.js';
import {
  createRideBodySchema,
  listRidesQuerySchema,
  rideIdParamsSchema,
  updateRideStatusBodySchema,
} from './rides.validators.js';

const ridesRouter = Router();

ridesRouter.use(noStore, authenticate);

ridesRouter.post(
  '/',
  authorize(UserRole.CUSTOMER),
  validateRequest({ body: createRideBodySchema }),
  createRideHandler,
);

ridesRouter.get(
  '/',
  authorize(UserRole.CUSTOMER, UserRole.DRIVER, UserRole.ADMIN),
  validateRequest({ query: listRidesQuerySchema }),
  listRidesHandler,
);

ridesRouter.get(
  '/:id',
  authorize(UserRole.CUSTOMER, UserRole.DRIVER, UserRole.ADMIN),
  validateRequest({ params: rideIdParamsSchema }),
  getRideByIdHandler,
);

ridesRouter.post(
  '/:id/accept',
  authorize(UserRole.DRIVER),
  validateRequest({ params: rideIdParamsSchema }),
  acceptRideHandler,
);

ridesRouter.patch(
  '/:id/status',
  authorize(UserRole.DRIVER),
  validateRequest({ params: rideIdParamsSchema, body: updateRideStatusBodySchema }),
  updateRideStatusHandler,
);

ridesRouter.post(
  '/:id/cancel',
  authorize(UserRole.CUSTOMER),
  validateRequest({ params: rideIdParamsSchema }),
  cancelRideHandler,
);

export { ridesRouter };
