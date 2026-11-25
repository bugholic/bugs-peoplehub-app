import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@clerk/expo';

import { request, requestText, type ApiRequest } from '@/lib/api';

export function useApi() {
  const { getToken } = useAuth();

  return useCallback(
    function call<T>(path: string, init: Omit<ApiRequest, 'token'> = {}): Promise<T> {
      const tokenPromise = getToken();
      return tokenPromise.then((token) => request<T>(path, { ...init, token }));
    },
    [getToken],
  );
}

export function useApiText() {
  const { getToken } = useAuth();

  return useCallback(
    function call(path: string, init: Omit<ApiRequest, 'token'> = {}): Promise<string> {
      const tokenPromise = getToken();
      return tokenPromise.then((token) => requestText(path, { ...init, token }));
    },
    [getToken],
  );
}

export function useAuthToken() {
  const { getToken, isSignedIn } = useAuth();
  const [state, setState] = useState<{ signedIn: boolean; token: string | null }>({
    signedIn: false,
    token: null,
  });

  useEffect(() => {
    if (!isSignedIn) return;
    let active = true;
    getToken()
      .then((value) => {
        if (active) setState({ signedIn: true, token: value ?? null });
      })
      .catch(() => {
        if (active) setState({ signedIn: true, token: null });
      });
    return () => {
      active = false;
    };
  }, [getToken, isSignedIn]);

  if (!isSignedIn) return null;
  return state.signedIn ? state.token : null;
}
