import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { useAuth } from '@clerk/expo';

import { useAsync } from '@/hooks/use-async';
import { useApi } from '@/hooks/use-api';
import type { AuthSession, Me, Role } from '@/lib/types';

type MeValue = {
  loading: boolean;
  error: unknown;
  session: AuthSession | null;
  employeeId: string | null;
  employee: Me['employee'] | null;
  organization: Me['organization'] | null;
  shift: Me['shift'];
  timeZone: string | null;
  role: Role;
  isAdmin: boolean;
  isManager: boolean;
  reload: () => void;
  refresh: () => void;
};

const MeContext = createContext<MeValue | null>(null);

export function MeProvider({ children }: { children: ReactNode }) {
  const { isSignedIn, orgId } = useAuth();
  const api = useApi();
  const enabled = Boolean(isSignedIn && orgId);
  const state = useAsync((signal) => api<Me>('/api/me', { signal }), [api, orgId], { enabled });

  // /api/me was only read on mount / org switch / pull-to-refresh, so changes made elsewhere (e.g. HR assigning
  // your reporting manager on the web) stayed hidden until a restart. Re-read it whenever the app is foregrounded.
  const { refresh } = state;
  useEffect(() => {
    if (!enabled) return;
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') refresh();
    });
    return () => sub.remove();
  }, [enabled, refresh]);

  const value = useMemo<MeValue>(() => {
    const session = state.data?.session ?? null;
    const role = session?.role ?? 'EMPLOYEE';
    return {
      loading: state.loading,
      error: state.error,
      session,
      employeeId: session?.employeeId ?? null,
      employee: state.data?.employee ?? null,
      organization: state.data?.organization ?? null,
      shift: state.data?.shift ?? null,
      timeZone: state.data?.timeZone ?? null,
      role,
      isAdmin: role === 'ADMIN',
      isManager: role === 'ADMIN' || role === 'MANAGER',
      reload: state.reload,
      refresh: state.refresh,
    };
  }, [state.data, state.error, state.loading, state.reload, state.refresh]);

  return <MeContext.Provider value={value}>{children}</MeContext.Provider>;
}

export function useMe(): MeValue {
  const value = useContext(MeContext);
  if (!value) throw new Error('useMe must be used inside MeProvider');
  return value;
}
