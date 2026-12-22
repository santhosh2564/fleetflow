import { createHttpApiError, normalizeUnknownError } from './apiError';
import { env } from './env';

export type QueryParamValue = string | number | boolean | null | undefined;
export type QueryParams = Record<string, QueryParamValue>;

export interface ApiClientConfig {
  getAccessToken?: () => string | null;
  onUnauthorized?: () => void;
  defaultTimeoutMs?: number;
}

export interface RequestOptions {
  params?: QueryParams;
  headers?: HeadersInit;
  signal?: AbortSignal;
  timeoutMs?: number;
  skipAuth?: boolean;
}

const DEFAULT_TIMEOUT_MS = 10_000;

let clientConfig: ApiClientConfig = {
  defaultTimeoutMs: DEFAULT_TIMEOUT_MS,
};

/**
 * Configures auth token lookup and unauthorized handling once authentication is wired up.
 */
export function configureApiClient(config: ApiClientConfig): void {
  clientConfig = {
    ...clientConfig,
    ...config,
  };
}

function buildUrl(path: string, params?: QueryParams): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const fullPath = `${env.apiBaseUrl}${normalizedPath}`;

  if (!params) {
    return fullPath;
  }

  const searchParams = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      searchParams.set(key, String(value));
    }
  }

  const query = searchParams.toString();
  return query ? `${fullPath}?${query}` : fullPath;
}

function parseResponseBody(text: string, contentType: string | null): unknown {
  if (!text) {
    return undefined;
  }
  if (contentType?.includes('application/json')) {
    try {
      return JSON.parse(text) as unknown;
    } catch {
      return undefined;
    }
  }
  return text;
}

async function request<TResponse>(
  method: string,
  path: string,
  body?: unknown,
  options: RequestOptions = {},
): Promise<TResponse> {
  const url = buildUrl(path, options.params);
  const headers = new Headers(options.headers);
  headers.set('Accept', 'application/json');

  if (body !== undefined) {
    headers.set('Content-Type', 'application/json');
  }

  if (!options.skipAuth) {
    const token = clientConfig.getAccessToken?.();
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  }

  const controller = new AbortController();
  const timeoutMs = options.timeoutMs ?? clientConfig.defaultTimeoutMs ?? DEFAULT_TIMEOUT_MS;
  let didTimeout = false;

  const timeoutId = globalThis.setTimeout(() => {
    didTimeout = true;
    controller.abort();
  }, timeoutMs);

  const forwardAbort = () => controller.abort();
  if (options.signal) {
    if (options.signal.aborted) {
      controller.abort();
    } else {
      options.signal.addEventListener('abort', forwardAbort, { once: true });
    }
  }

  try {
    const response = await fetch(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    const text = await response.text();
    const payload = parseResponseBody(text, response.headers.get('content-type'));

    if (!response.ok) {
      if (response.status === 401 && !options.skipAuth) {
        clientConfig.onUnauthorized?.();
      }
      throw createHttpApiError(response.status, payload);
    }

    return payload as TResponse;
  } catch (error) {
    throw normalizeUnknownError(error, didTimeout);
  } finally {
    globalThis.clearTimeout(timeoutId);
    options.signal?.removeEventListener('abort', forwardAbort);
  }
}

export const apiClient = {
  get<TResponse>(path: string, options?: RequestOptions): Promise<TResponse> {
    return request<TResponse>('GET', path, undefined, options);
  },
  post<TResponse, TBody = unknown>(
    path: string,
    body?: TBody,
    options?: RequestOptions,
  ): Promise<TResponse> {
    return request<TResponse>('POST', path, body, options);
  },
  patch<TResponse, TBody = unknown>(
    path: string,
    body?: TBody,
    options?: RequestOptions,
  ): Promise<TResponse> {
    return request<TResponse>('PATCH', path, body, options);
  },
  put<TResponse, TBody = unknown>(
    path: string,
    body?: TBody,
    options?: RequestOptions,
  ): Promise<TResponse> {
    return request<TResponse>('PUT', path, body, options);
  },
  delete<TResponse>(path: string, options?: RequestOptions): Promise<TResponse> {
    return request<TResponse>('DELETE', path, undefined, options);
  },
};
