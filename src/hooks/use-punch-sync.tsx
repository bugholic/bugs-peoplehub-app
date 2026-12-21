import { useAuth } from '@clerk/expo';
import * as Crypto from 'expo-crypto';
import * as Location from 'expo-location';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { useMe } from '@/hooks/use-me';
import { enqueuePunch, getPunch, listPunches, removePunch, type OutboxPunch, type PunchAction } from '@/lib/punch-outbox';
import { syncEngine } from '@/lib/sync/engine';
import type { AttendanceLog } from '@/lib/types';

/** While anything is queued, retry this often (also retried on app foreground and on every new punch). */
const RETRY_INTERVAL_MS = 30_000;

export type PunchOutcome =
  | { status: 'synced'; log: AttendanceLog | null }
  | { status: 'queued' }
  | { status: 'failed'; error: string };

type PunchSyncValue = {
  /** Punches waiting to sync, oldest first. */
  pending: OutboxPunch[];
  /** Punches the server rejected; they won't be retried. */
  failed: OutboxPunch[];
  /** Records the punch locally, then tries to sync it right away. */
  punch: (action: PunchAction) => Promise<PunchOutcome>;
  syncNow: () => Promise<void>;
  dismissFailed: (clientId: string) => Promise<void>;
  /** Called with the server's log each time a queued punch syncs, before `pending` updates. */
  subscribe: (listener: (log: AttendanceLog) => void) => () => void;
};

const PunchSyncContext = createContext<PunchSyncValue | null>(null);

async function currentLocation() {
  try {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (permission.status !== 'granted') return null;
    const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    return {
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
      accuracy: position.coords.accuracy ?? null,
    };
  } catch {
    return null;
  }
}

export function PunchSyncProvider({ children }: { children: ReactNode }) {
  const { orgId } = useAuth();
  const { employeeId } = useMe();
  const [rows, setRows] = useState<OutboxPunch[]>([]);

  // The drain loop outlives renders, so it reads the latest identity through a ref.
  const ctx = useRef({ employeeId, orgId });
  const listeners = useRef(new Set<(log: AttendanceLog) => void>());

  useEffect(() => {
    ctx.current = { employeeId, orgId };
  }, [employeeId, orgId]);

  const reload = useCallback(async () => {
    const { employeeId: employee, orgId: org } = ctx.current;
    if (!employee || !org) {
      setRows([]);
      return;
    }
    setRows(await listPunches(employee, org));
  }, []);

  // The replay itself lives in the sync engine (single-flight, shared with the background task); this provider
  // only mirrors the outbox into state and fans synced logs out to subscribers.
  const syncNow = useCallback(async (): Promise<void> => {
    try {
      await syncEngine.drainPunchOutbox();
    } finally {
      await reload();
    }
  }, [reload]);

  useEffect(() => {
    syncEngine.setPunchListener((log) => {
      listeners.current.forEach((listener) => listener(log));
      reload().catch(() => undefined);
    });
    return () => syncEngine.setPunchListener(null);
  }, [reload]);

  const punch = useCallback(
    async (action: PunchAction): Promise<PunchOutcome> => {
      const { employeeId: employee, orgId: org } = ctx.current;
      if (!employee || !org) return { status: 'failed', error: 'You are not signed in to an organization' };

      // Stamp the tap before the (possibly slow) location fix so the recorded time is when the user pressed it.
      const occurredAt = new Date().toISOString();
      const clientId = Crypto.randomUUID();
      const location = await currentLocation();

      await enqueuePunch({ clientId, employeeId: employee, orgId: org, action, occurredAt, ...location });
      await reload();
      await syncNow();

      const row = await getPunch(clientId);
      if (!row) return { status: 'synced', log: null };
      if (row.status === 'failed') return { status: 'failed', error: row.lastError ?? 'The server rejected this punch' };
      return { status: 'queued' };
    },
    [reload, syncNow],
  );

  const dismissFailed = useCallback(
    async (clientId: string) => {
      await removePunch(clientId);
      await reload();
    },
    [reload],
  );

  const subscribe = useCallback((listener: (log: AttendanceLog) => void) => {
    listeners.current.add(listener);
    return () => {
      listeners.current.delete(listener);
    };
  }, []);

  // Load the outbox for this account and drain it whenever the account changes.
  useEffect(() => {
    reload().then(syncNow, () => undefined);
  }, [employeeId, orgId, reload, syncNow]);

  // The engine drains punches on foreground (syncAll); re-read the outbox here so the card catches up.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') reload().catch(() => undefined);
    });
    return () => sub.remove();
  }, [reload]);

  const pending = useMemo(() => rows.filter((row) => row.status === 'pending'), [rows]);
  const failed = useMemo(() => rows.filter((row) => row.status === 'failed'), [rows]);

  // Retry on a timer only while something is waiting.
  const hasPending = pending.length > 0;
  useEffect(() => {
    if (!hasPending) return;
    const timer = setInterval(() => syncNow().catch(() => undefined), RETRY_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [hasPending, syncNow]);

  const value = useMemo<PunchSyncValue>(
    () => ({ pending, failed, punch, syncNow, dismissFailed, subscribe }),
    [pending, failed, punch, syncNow, dismissFailed, subscribe],
  );

  return <PunchSyncContext.Provider value={value}>{children}</PunchSyncContext.Provider>;
}

export function usePunchSync(): PunchSyncValue {
  const value = useContext(PunchSyncContext);
  if (!value) throw new Error('usePunchSync must be used inside PunchSyncProvider');
  return value;
}
