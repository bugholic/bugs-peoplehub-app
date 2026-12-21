import type { LeaveBalances, LeaveRequest, Regularization, RemoteRequest } from '@/lib/types';

/**
 * Self-service writes that work offline. Each queued row in `mutation_outbox` is one of these kinds; the
 * definition says how to replay it (`request`), which cached GETs to refetch once the server accepted it
 * (`invalidates`, path prefixes) and how to show it on top of cached server data until then (`overlay`).
 *
 * Overlays are pure functions of (cached server data, pending mutation), applied at read time in
 * `useLocalQuery`. Nothing is written into the cache optimistically, so a rejected or discarded mutation
 * simply stops being applied: there's no rollback step.
 *
 * Admin setup (employees, structure, holidays, locations, organization, uploads) is intentionally not here:
 * it's online-only through `engine.online()`.
 */

type Person = { id: string; name: string; empCode: string };

export type MutationPayloads = {
  'leave.apply': {
    leaveTypeId: string;
    fromDate: string;
    toDate: string;
    dayPart: 'FULL' | 'FIRST_HALF' | 'SECOND_HALF';
    reason: string;
    /** Display-only, for the optimistic row. */
    leaveType: { id: string; name: string; code: string };
    employee: Person;
    /** Client-side estimate (weekdays); the server's own count replaces it after sync. */
    days: number;
  };
  'leave.cancel': { id: string; days: number; previousStatus: LeaveRequest['status']; leaveTypeId: string };
  'leave.decide': { id: string; approve: boolean };
  'regularization.request': { date: string; checkIn: string; checkOut: string; reason: string; employee: Person };
  'regularization.decide': { id: string; approve: boolean };
  'remote.decide': { id: string; approve: boolean };
};

export type MutationKind = keyof MutationPayloads;

export type QueuedMutation<K extends MutationKind = MutationKind> = {
  id: string;
  kind: K;
  payload: MutationPayloads[K];
  status: 'pending' | 'failed';
  attempts: number;
  lastError: string | null;
  createdAt: number;
};

type HttpRequest = { method: 'POST' | 'PATCH' | 'PUT' | 'DELETE'; path: string; body?: unknown };

type Definition<K extends MutationKind> = {
  label: (payload: MutationPayloads[K]) => string;
  request: (payload: MutationPayloads[K]) => HttpRequest;
  invalidates: string[];
  overlay?: (key: string, data: unknown, mutation: QueuedMutation<K>) => unknown;
};

/** `/api/leave/requests?scope=mine` → { path: '/api/leave/requests', params } */
function parseKey(key: string) {
  const [path, query = ''] = key.split('?');
  const params = new Map<string, string>();
  for (const part of query.split('&')) {
    if (!part) continue;
    const [k, v = ''] = part.split('=');
    params.set(decodeURIComponent(k), decodeURIComponent(v));
  }
  return { path, params };
}

/** Optimistic rows carry this id until the server's own row replaces them. */
export const localId = (mutationId: string) => `local:${mutationId}`;
export const isLocalId = (id: string) => id.startsWith('local:');
export const mutationIdOf = (id: string) => id.slice('local:'.length);

type Items<T> = { items: T[] };
const isItems = <T,>(data: unknown): data is Items<T> =>
  Boolean(data && typeof data === 'object' && Array.isArray((data as Items<T>).items));
const isBalances = (data: unknown): data is LeaveBalances =>
  Boolean(data && typeof data === 'object' && Array.isArray((data as LeaveBalances).balances));

function adjustBalance(data: LeaveBalances, leaveTypeId: string, pendingDelta: number): LeaveBalances {
  return {
    ...data,
    balances: data.balances.map((balance) =>
      balance.leaveTypeId === leaveTypeId
        ? {
            ...balance,
            pending: Math.max(0, balance.pending + pendingDelta),
            available: balance.paid ? balance.available - pendingDelta : balance.available,
          }
        : balance,
    ),
  };
}

function decideOverlay<T extends { id: string; status: string }>(
  listPath: string,
  key: string,
  data: unknown,
  payload: { id: string; approve: boolean },
): unknown {
  const { path, params } = parseKey(key);
  if (path !== listPath || !isItems<T>(data)) return data;
  // A "pending only" list drops the decided item; other lists show its new status.
  if (params.get('status') === 'PENDING') {
    return { ...data, items: data.items.filter((item) => item.id !== payload.id) };
  }
  const status = payload.approve ? 'APPROVED' : 'REJECTED';
  return { ...data, items: data.items.map((item) => (item.id === payload.id ? { ...item, status } : item)) };
}

const definitions: { [K in MutationKind]: Definition<K> } = {
  'leave.apply': {
    label: (p) => `Leave request: ${p.leaveType.name}, ${p.fromDate}${p.toDate !== p.fromDate ? ` to ${p.toDate}` : ''}`,
    request: (p) => ({
      method: 'POST',
      path: '/api/leave/requests',
      body: { leaveTypeId: p.leaveTypeId, fromDate: p.fromDate, toDate: p.toDate, dayPart: p.dayPart, reason: p.reason },
    }),
    invalidates: ['/api/leave/requests', '/api/leave/balances', '/api/attendance?'],
    overlay: (key, data, m) => {
      const { path, params } = parseKey(key);
      const p = m.payload;
      if (path === '/api/leave/balances' && isBalances(data)) return adjustBalance(data, p.leaveTypeId, p.days);
      if (path !== '/api/leave/requests' || params.get('scope') !== 'mine' || !isItems<LeaveRequest>(data)) return data;
      const row: LeaveRequest = {
        id: localId(m.id),
        employee: p.employee,
        leaveType: p.leaveType,
        fromDate: p.fromDate,
        toDate: p.toDate,
        dayPart: p.dayPart,
        days: p.days,
        reason: p.reason,
        status: 'PENDING',
        approver: null,
        decisionNote: null,
        decidedAt: null,
        createdAt: new Date(m.createdAt).toISOString(),
      };
      return { ...data, items: [row, ...data.items] };
    },
  },
  'leave.cancel': {
    label: () => 'Cancel leave request',
    request: (p) => ({ method: 'POST', path: `/api/leave/requests/${p.id}/cancel` }),
    invalidates: ['/api/leave/requests', '/api/leave/balances', '/api/attendance?'],
    overlay: (key, data, m) => {
      const { path } = parseKey(key);
      const p = m.payload;
      if (path === '/api/leave/balances' && isBalances(data)) {
        return p.previousStatus === 'PENDING' ? adjustBalance(data, p.leaveTypeId, -p.days) : data;
      }
      if (path !== '/api/leave/requests' || !isItems<LeaveRequest>(data)) return data;
      return { ...data, items: data.items.map((item) => (item.id === p.id ? { ...item, status: 'CANCELLED' } : item)) };
    },
  },
  'leave.decide': {
    label: (p) => (p.approve ? 'Approve leave' : 'Reject leave'),
    request: (p) => ({ method: 'POST', path: `/api/leave/requests/${p.id}/${p.approve ? 'approve' : 'reject'}`, body: {} }),
    invalidates: ['/api/leave/requests'],
    overlay: (key, data, m) => decideOverlay<LeaveRequest>('/api/leave/requests', key, data, m.payload),
  },
  'regularization.request': {
    label: (p) => `Attendance correction for ${p.date}`,
    request: (p) => ({
      method: 'POST',
      path: '/api/attendance/regularizations',
      body: { date: p.date, checkIn: p.checkIn, checkOut: p.checkOut, reason: p.reason },
    }),
    invalidates: ['/api/attendance/regularizations', '/api/attendance?'],
    overlay: (key, data, m) => {
      const { path, params } = parseKey(key);
      if (path !== '/api/attendance/regularizations' || params.get('scope') !== 'mine') return data;
      if (!isItems<Regularization>(data)) return data;
      const p = m.payload;
      const row: Regularization = {
        id: localId(m.id),
        employee: p.employee,
        date: p.date,
        checkIn: p.checkIn,
        checkOut: p.checkOut,
        reason: p.reason,
        status: 'PENDING',
        approver: null,
        decisionNote: null,
        decidedAt: null,
        createdAt: new Date(m.createdAt).toISOString(),
      };
      return { ...data, items: [row, ...data.items] };
    },
  },
  'regularization.decide': {
    label: (p) => (p.approve ? 'Approve attendance correction' : 'Reject attendance correction'),
    request: (p) => ({
      method: 'POST',
      path: `/api/attendance/regularizations/${p.id}/${p.approve ? 'approve' : 'reject'}`,
      body: {},
    }),
    invalidates: ['/api/attendance/regularizations', '/api/attendance/report'],
    overlay: (key, data, m) => decideOverlay<Regularization>('/api/attendance/regularizations', key, data, m.payload),
  },
  'remote.decide': {
    label: (p) => (p.approve ? 'Approve remote work' : 'Reject remote work'),
    request: (p) => ({
      method: 'POST',
      path: `/api/attendance/remote-requests/${p.id}/${p.approve ? 'approve' : 'reject'}`,
      body: {},
    }),
    invalidates: ['/api/attendance/remote-requests', '/api/attendance/report'],
    overlay: (key, data, m) => decideOverlay<RemoteRequest>('/api/attendance/remote-requests', key, data, m.payload),
  },
};

export function definitionOf<K extends MutationKind>(kind: K): Definition<K> {
  return definitions[kind] as Definition<K>;
}

export function describeMutation(mutation: QueuedMutation): string {
  return definitionOf(mutation.kind).label(mutation.payload as never);
}

/** Cached server data for `key` with every pending mutation applied, oldest first. Failed ones are skipped. */
export function applyOverlays(key: string, data: unknown, mutations: readonly QueuedMutation[]): unknown {
  if (data == null) return data;
  let next: unknown = data;
  for (const mutation of mutations) {
    if (mutation.status !== 'pending') continue;
    const overlay = definitionOf(mutation.kind).overlay as
      | ((key: string, data: unknown, mutation: QueuedMutation) => unknown)
      | undefined;
    if (overlay) next = overlay(key, next, mutation);
  }
  return next;
}

/** Leave-day estimate for the optimistic row: weekdays in the range, or 0.5 for a half day. */
export function estimateLeaveDays(fromDate: string, toDate: string, dayPart: 'FULL' | 'FIRST_HALF' | 'SECOND_HALF') {
  if (dayPart !== 'FULL') return 0.5;
  const start = new Date(`${fromDate}T00:00:00Z`);
  const end = new Date(`${toDate}T00:00:00Z`);
  let days = 0;
  for (let d = start; d <= end; d = new Date(d.getTime() + 86_400_000)) {
    const weekday = d.getUTCDay();
    if (weekday !== 0 && weekday !== 6) days += 1;
  }
  return days;
}
