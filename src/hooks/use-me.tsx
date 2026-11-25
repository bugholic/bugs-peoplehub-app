import { createContext, useContext, useMemo, type ReactNode } from 'react';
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

  const value = useMemo<MeValue>(() => {
    const session = state.data?.session ?? null;
    const role = session?.role ?? 'EMPLOYEE';
    return {
      loading: state.loading,
      error: state.error,
      session,
      employeeId: session?.employeeId ?? null,
      employee: state.data?.employee ?? null,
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
