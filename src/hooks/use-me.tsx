import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { useAuth } from '@clerk/expo';

import { useLocalQuery } from '@/hooks/use-local-query';
import { syncEngine } from '@/lib/sync/engine';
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
  const enabled = Boolean(isSignedIn && orgId);
  // From the local cache, so the app opens offline with the last known profile. The sync engine refreshes it
  // on foreground (changes made elsewhere, e.g. HR assigning your reporting manager on the web, show up then).
  const state = useLocalQuery<Me>('/api/me', { enabled });

  // Punch replay (and the background task) need the employee id; it's only known from /api/me.
  const employeeId = state.data?.session?.employeeId ?? null;
  useEffect(() => {
    const identity = syncEngine.getIdentity();
    if (identity && employeeId && identity.employeeId !== employeeId) {
      syncEngine.setIdentity({ ...identity, employeeId }).catch(() => undefined);
    }
  }, [employeeId]);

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
