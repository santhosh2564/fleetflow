export interface ApiErrorDetail {
  path?: string;
  message: string;
}

export interface ApiErrorEnvelope {
  error?: {
    code?: string;
    message?: string;
    details?: ApiErrorDetail[];
    requestId?: string;
  };
  message?: string;
}

export interface ApiErrorOptions {
  status: number;
  code: string;
  message: string;
  details?: ApiErrorDetail[];
  requestId?: string;
  isNetworkError?: boolean;
  isTimeout?: boolean;
  cause?: unknown;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: ApiErrorDetail[];
  readonly requestId?: string;
  readonly isNetworkError: boolean;
  readonly isTimeout: boolean;

  constructor(options: ApiErrorOptions) {
    super(options.message, { cause: options.cause });
    this.name = 'ApiError';
    this.status = options.status;
    this.code = options.code;
    this.details = options.details ?? [];
    this.requestId = options.requestId;
    this.isNetworkError = options.isNetworkError ?? false;
    this.isTimeout = options.isTimeout ?? false;
  }

  get isClientError(): boolean {
    return this.status >= 400 && this.status < 500;
  }

  get isRetryable(): boolean {
    return this.isNetworkError || this.isTimeout || this.status >= 500 || this.status === 429;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

function defaultMessageForStatus(status: number): string {
  switch (status) {
    case 400:
      return 'Please check the submitted information and try again.';
    case 401:
      return 'Your session is invalid or has expired. Please sign in again.';
    case 403:
      return 'You do not have permission to perform this action.';
    case 404:
      return 'The requested resource could not be found.';
    case 409:
      return 'This action conflicts with the current state. Refresh and try again.';
    case 429:
      return 'Too many requests. Please wait a moment and try again.';
    default:
      return status >= 500
        ? 'The server encountered an unexpected error. Please try again.'
        : 'The request could not be completed.';
  }
}

export function createHttpApiError(status: number, payload: unknown): ApiError {
  const envelope =
    typeof payload === 'object' && payload !== null ? (payload as ApiErrorEnvelope) : undefined;
  const errorBody = envelope?.error;
  const message =
    errorBody?.message ||
    (typeof envelope?.message === 'string' ? envelope.message : undefined) ||
    defaultMessageForStatus(status);

  return new ApiError({
    status,
    code: errorBody?.code || `HTTP_${status}`,
    message,
    details: Array.isArray(errorBody?.details) ? errorBody.details : [],
    requestId: errorBody?.requestId,
  });
}

export function normalizeUnknownError(error: unknown, didTimeout = false): ApiError {
  if (isApiError(error)) {
    return error;
  }

  if (didTimeout) {
    return new ApiError({
      status: 0,
      code: 'REQUEST_TIMEOUT',
      message: 'The request timed out. Please check your connection and try again.',
      isTimeout: true,
      cause: error,
    });
  }

  if (error instanceof TypeError) {
    return new ApiError({
      status: 0,
      code: 'NETWORK_ERROR',
      message: 'Unable to reach the server. Please verify the API is running and try again.',
      isNetworkError: true,
      cause: error,
    });
  }

  return new ApiError({
    status: 0,
    code: 'UNKNOWN_ERROR',
    message:
      error instanceof Error && error.message
        ? error.message
        : 'An unexpected error occurred. Please try again.',
    cause: error,
  });
}

export function getErrorMessage(error: unknown): string {
  return normalizeUnknownError(error).message;
}
