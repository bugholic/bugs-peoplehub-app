import { getClerkInstance } from '@clerk/expo';

import { ApiError, request, requestText, type ApiRequest } from '@/lib/api';

export type ApiCall = <T>(path: string, init?: Omit<ApiRequest, 'token'>) => Promise<T>;
export type TokenSource = () => Promise<string | null>;

let tokenSource: TokenSource | null = null;

/** Set by SyncProvider from Clerk's `useAuth().getToken`; the background task falls back to the Clerk singleton. */
export function setTokenSource(source: TokenSource | null) {
  tokenSource = source;
}

async function token(): Promise<string | null> {
  if (tokenSource) return tokenSource();
  try {
    const clerk = getClerkInstance();
    return (await clerk?.session?.getToken()) ?? null;
  } catch {
    return null;
  }
}

/** The only way the app reaches the API: the sync engine, the punch drain and online-only actions use it. */
export const apiCall: ApiCall = async <T>(path: string, init: Omit<ApiRequest, 'token'> = {}) =>
  request<T>(path, { ...init, token: await token() });

export const apiCallText = async (path: string, init: Omit<ApiRequest, 'token'> = {}) =>
  requestText(path, { ...init, token: await token() });

/**
 * A 4xx means the server understood and refused (already checked in, not enough balance, ...), so retrying
 * can't help. 401 (token), 408, 429 and 409 IDEMPOTENCY_IN_PROGRESS are transient, as are network errors,
 * timeouts and 5xx.
 */
export function isPermanentError(error: unknown): boolean {
  if (!(error instanceof ApiError)) return false;
  if (error.status < 400 || error.status >= 500) return false;
  if (error.status === 401 || error.status === 408 || error.status === 429) return false;
  if (error.status === 409 && error.code === 'IDEMPOTENCY_IN_PROGRESS') return false;
  return true;
}
