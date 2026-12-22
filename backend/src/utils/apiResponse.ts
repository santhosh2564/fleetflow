import type { Response } from 'express';
import type { ApiErrorDetail } from './appError.js';

export interface SuccessResponseOptions<TData = unknown, TMeta = unknown> {
  statusCode?: number;
  message?: string;
  data?: TData;
  meta?: TMeta;
}

export interface ApiSuccessBody<TData = unknown, TMeta = unknown> {
  success: true;
  message?: string;
  data?: TData;
  meta?: TMeta;
}

export interface ApiErrorBody {
  success: false;
  error: {
    code: string;
    message: string;
    details?: ApiErrorDetail[];
    requestId?: string;
  };
}

export function sendSuccess<TData = unknown, TMeta = unknown>(
  res: Response,
  options: SuccessResponseOptions<TData, TMeta> = {},
): Response<ApiSuccessBody<TData, TMeta>> {
  const { statusCode = 200, message, data, meta } = options;
  const body: ApiSuccessBody<TData, TMeta> = { success: true };

  if (message !== undefined) {
    body.message = message;
  }
  if (data !== undefined) {
    body.data = data;
  }
  if (meta !== undefined) {
    body.meta = meta;
  }

  return res.status(statusCode).json(body);
}

export function sendCreated<TData = unknown, TMeta = unknown>(
  res: Response,
  data: TData,
  message?: string,
  meta?: TMeta,
): Response<ApiSuccessBody<TData, TMeta>> {
  return sendSuccess(res, {
    statusCode: 201,
    message,
    data,
    meta,
  });
}

export function sendError(
  res: Response,
  statusCode: number,
  code: string,
  message: string,
  details?: ApiErrorDetail[],
  requestId?: string,
): Response<ApiErrorBody> {
  const error: ApiErrorBody['error'] = { code, message };

  if (details && details.length > 0) {
    error.details = details;
  }
  if (requestId) {
    error.requestId = requestId;
  }

  return res.status(statusCode).json({
    success: false,
    error,
  });
}
