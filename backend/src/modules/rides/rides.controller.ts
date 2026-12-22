import type { Request, Response } from 'express';
import { BadRequestError, sendCreated, sendSuccess, UnauthorizedError } from '../../utils/index.js';
import { formatZodIssues } from '../../middleware/index.js';
import { ridesService } from './rides.service.js';
import {
  type CreateRideInput,
  idempotencyKeyHeaderSchema,
  type ListRidesQuery,
  type RideIdParams,
  type UpdateRideStatusInput,
} from './rides.validators.js';

function getAuthenticatedUser(req: Request) {
  if (!req.user) {
    throw new UnauthorizedError('Authentication required.', 'UNAUTHORIZED');
  }
  return req.user;
}

function parseOptionalIdempotencyKey(req: Request): string | null {
  const raw = req.header('idempotency-key');
  if (raw === undefined) {
    return null;
  }

  const parsed = idempotencyKeyHeaderSchema.safeParse(raw);
  if (!parsed.success) {
    throw new BadRequestError(
      'Invalid Idempotency-Key header.',
      'VALIDATION_ERROR',
      formatZodIssues(parsed.error, 'headers.idempotency-key'),
    );
  }
  return parsed.data;
}

export async function createRideHandler(req: Request, res: Response): Promise<void> {
  const actor = getAuthenticatedUser(req);
  const input = (req.validated?.body ?? req.body) as CreateRideInput;
  const idempotencyKey = parseOptionalIdempotencyKey(req);

  const result = await ridesService.createRide(actor, input, idempotencyKey);

  if (result.idempotentReplay) {
    sendSuccess(res, {
      statusCode: 200,
      message: 'Existing ride request returned for duplicate submission.',
      data: result,
    });
    return;
  }

  sendCreated(res, result, 'Ride request created.');
}

export async function listRidesHandler(req: Request, res: Response): Promise<void> {
  const actor = getAuthenticatedUser(req);
  const query = (req.validated?.query ?? {}) as ListRidesQuery;

  const result = await ridesService.listRides(actor, query);
  sendSuccess(res, {
    statusCode: 200,
    data: { rides: result.rides, total: result.total },
    meta: result.meta,
  });
}

export async function getRideByIdHandler(req: Request, res: Response): Promise<void> {
  const actor = getAuthenticatedUser(req);
  const params = req.validated?.params as RideIdParams;

  const result = await ridesService.getRideById(actor, params.id);
  sendSuccess(res, { statusCode: 200, data: result });
}

export async function acceptRideHandler(req: Request, res: Response): Promise<void> {
  const actor = getAuthenticatedUser(req);
  const params = req.validated?.params as RideIdParams;

  const ride = await ridesService.acceptRide(actor, params.id);
  sendSuccess(res, {
    statusCode: 200,
    message: 'Ride accepted.',
    data: { ride },
  });
}

export async function updateRideStatusHandler(req: Request, res: Response): Promise<void> {
  const actor = getAuthenticatedUser(req);
  const params = req.validated?.params as RideIdParams;
  const body = (req.validated?.body ?? req.body) as UpdateRideStatusInput;

  const ride = await ridesService.updateRideStatus(actor, params.id, body.status);
  sendSuccess(res, {
    statusCode: 200,
    message: 'Ride status updated.',
    data: { ride },
  });
}

export async function cancelRideHandler(req: Request, res: Response): Promise<void> {
  const actor = getAuthenticatedUser(req);
  const params = req.validated?.params as RideIdParams;

  const ride = await ridesService.cancelRide(actor, params.id);
  sendSuccess(res, {
    statusCode: 200,
    message: 'Ride cancelled.',
    data: { ride },
  });
}

export const ridesController = {
  createRideHandler,
  listRidesHandler,
  getRideByIdHandler,
  acceptRideHandler,
  updateRideStatusHandler,
  cancelRideHandler,
};
