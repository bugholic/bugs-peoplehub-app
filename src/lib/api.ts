import { Platform } from 'react-native';

const configuredUrl = process.env.EXPO_PUBLIC_API_URL?.trim();

export const API_URL =
  (configuredUrl && configuredUrl.replace(/\/+$/, '')) ||
  (Platform.OS === 'android' ? 'http://10.0.2.2:3000' : 'http://localhost:3000');

export class ApiError extends Error {
  code: string;
  status: number;
  details?: { path: string; message: string }[];

  constructor(message: string, code: string, status: number, details?: { path: string; message: string }[]) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

/** Thrown by online-only actions (admin setup, uploads, exports) when the phone has no connection. */
export class OfflineError extends Error {
  constructor(message = 'You are offline. This action needs a connection.') {
    super(message);
    this.name = 'OfflineError';
  }
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof OfflineError) return error.message;
  if (error instanceof Error) {
    if (error.message === 'Network request failed') return `Can't reach the PeoplesHub API at ${API_URL}`;
    return error.message;
  }
  return 'Something went wrong';
}

export type ApiRequest = {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  token?: string | null;
  body?: unknown;
  form?: FormData;
  signal?: AbortSignal;
  /** Extra request headers, e.g. `Idempotency-Key` for replayed offline writes. */
  headers?: Record<string, string>;
};

async function send(path: string, init: ApiRequest): Promise<Response> {
  const headers: Record<string, string> = { Accept: 'application/json', ...init.headers };
  if (init.token) headers.Authorization = `Bearer ${init.token}`;

  let body: BodyInit | undefined;
  if (init.form) {
    body = init.form;
  } else if (init.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(init.body);
  }

  return fetch(`${API_URL}${path}`, {
    method: init.method ?? 'GET',
    headers,
    body,
    signal: init.signal,
  });
}

async function parse<T>(response: Response): Promise<T> {
  const raw = await response.text();
  const contentType = response.headers.get('content-type') ?? '';
  let payload: unknown = null;
  if (raw) {
    if (contentType.includes('application/json')) {
      try {
        payload = JSON.parse(raw);
      } catch {
        payload = null;
      }
    } else {
      payload = raw;
    }
  }

  if (!response.ok) {
    const error = (payload as { error?: { code?: string; message?: string; details?: { path: string; message: string }[] } })
      ?.error;
    throw new ApiError(
      error?.message ?? (typeof payload === 'string' && payload ? payload : `Request failed (${response.status})`),
      error?.code ?? 'REQUEST_FAILED',
      response.status,
      error?.details,
    );
  }

  return payload as T;
}

export function request<T>(path: string, init: ApiRequest = {}): Promise<T> {
  return send(path, init).then((response) => parse<T>(response));
}

export function requestText(path: string, init: ApiRequest = {}): Promise<string> {
  return send(path, init).then(async (response) => {
    const text = await response.text();
    if (!response.ok) {
      throw new ApiError(text || `Request failed (${response.status})`, 'REQUEST_FAILED', response.status);
    }
    return text;
  });
}

export function absoluteUrl(path: string | null | undefined): string | undefined {
  if (!path) return undefined;
  if (/^https?:\/\//i.test(path)) return path;
  return `${API_URL}${path}`;
}
