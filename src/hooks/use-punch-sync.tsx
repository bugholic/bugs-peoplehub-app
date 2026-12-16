import { useAuth } from '@clerk/expo';
import * as Crypto from 'expo-crypto';
import * as Location from 'expo-location';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { useApi } from '@/hooks/use-api';
import { useMe } from '@/hooks/use-me';
import { ApiError, errorMessage } from '@/lib/api';
import {
  enqueuePunch,
  getPunch,
  listPunches,
  markFailed,
  recordAttempt,
  removePunch,
  type OutboxPunch,
  type PunchAction,
} from '@/lib/punch-outbox';
import type { AttendanceLog } from '@/lib/types';

/** How long one replay request may take before it counts as "offline" and stays queued. */
const REQUEST_TIMEOUT_MS = 10_000;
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

/**
 * A 4xx means the server understood and refused (already checked in, punch too old, ...), so retrying can't help.
 * 401 (token), 408 and 429 are transient, as are network errors, timeouts and 5xx.
 */
function isPermanent(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    error.status >= 400 &&
    error.status < 500 &&
    error.status !== 401 &&
    error.status !== 408 &&
    error.status !== 429
  );
}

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
  const api = useApi();
  const [rows, setRows] = useState<OutboxPunch[]>([]);

  // The drain loop outlives renders, so it reads the latest identity and api through refs.
  const ctx = useRef({ api, employeeId, orgId });
  const listeners = useRef(new Set<(log: AttendanceLog) => void>());
  const running = useRef<Promise<void> | null>(null);
  const queued = useRef<Promise<void> | null>(null);

  useEffect(() => {
    ctx.current = { api, employeeId, orgId };
  }, [api, employeeId, orgId]);

  const reload = useCallback(async () => {
    const { employeeId: employee, orgId: org } = ctx.current;
    if (!employee || !org) {
      setRows([]);
      return;
    }
    setRows(await listPunches(employee, org));
  }, []);

  const drainOnce = useCallback(async () => {
    const { api: call, employeeId: employee, orgId: org } = ctx.current;
    if (!employee || !org) return;

    const batch = (await listPunches(employee, org)).filter((row) => row.status === 'pending');
    for (const row of batch) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
      try {
        const body: Record<string, unknown> = { clientId: row.clientId, occurredAt: row.occurredAt };
        if (row.latitude !== null && row.longitude !== null) {
          body.latitude = row.latitude;
          body.longitude = row.longitude;
          if (row.accuracy !== null) body.accuracy = row.accuracy;
        }
        const log = await call<AttendanceLog>(`/api/attendance/${row.action}`, {
          method: 'POST',
          body,
          signal: controller.signal,
        });
        await removePunch(row.clientId);
        listeners.current.forEach((listener) => listener(log));
        await reload();
      } catch (err) {
        if (isPermanent(err)) {
          await markFailed(row.clientId, errorMessage(err));
          await reload();
          continue;
        }
        // Offline or flaky: keep this and everything after it, in order, for the next attempt.
        await recordAttempt(row.clientId, errorMessage(err));
        break;
      } finally {
        clearTimeout(timer);
      }
    }
    await reload();
  }, [reload]);

  // Single-flight: at most one drain runs, and any number of callers during it share one follow-up run.
  const syncNow = useCallback((): Promise<void> => {
    const start = () => {
      const current = drainOnce().finally(() => {
        running.current = null;
      });
      running.current = current;
      return current;
    };
    if (!running.current) return start();
    if (!queued.current) {
      queued.current = running.current.then(() => {
        queued.current = null;
        return start();
      });
    }
    return queued.current;
  }, [drainOnce]);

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

  // Retry on foreground.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') syncNow().catch(() => undefined);
    });
    return () => sub.remove();
  }, [syncNow]);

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
