import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';

import { syncEngine } from '@/lib/sync/engine';
import type { EventsMonth } from '@/lib/types';

export const eventsKey = (month: string) => `/api/events?month=${month}`;

const subscribeOwner = (onChange: () => void) =>
  syncEngine.subscribe((event) => {
    if (event.type === 'identity') onChange();
  });

type Entry = { data: EventsMonth | null; settled: boolean };

/**
 * Several months of events from the phone's cache, refreshed in the background when stale. `useLocalQuery`
 * reads one key, and the feed's list of months grows as the person scrolls back.
 */
export function useEventMonths(months: string[], enabled: boolean) {
  const owner = useSyncExternalStore(subscribeOwner, syncEngine.getOwner);
  const [entries, setEntries] = useState<Record<string, Entry>>({});
  const list = months.join(',');

  useEffect(() => {
    if (!enabled || !owner || !list) return;
    let cancelled = false;
    const wanted = list.split(',');
    const read = async (month: string, settled: boolean) => {
      const cached = await syncEngine.readResource(eventsKey(month));
      if (cancelled) return;
      setEntries((current) => {
        const id = `${owner}|${month}`;
        return {
          ...current,
          [id]: { data: (cached?.data as EventsMonth | undefined) ?? null, settled: settled || Boolean(current[id]?.settled) },
        };
      });
    };
    for (const month of wanted) {
      void read(month, false)
        .then(() => syncEngine.ensureFresh(eventsKey(month)))
        .then(() => read(month, true));
    }
    const unsubscribe = syncEngine.subscribe((event) => {
      const month = event.type === 'resource' ? wanted.find((m) => eventsKey(m) === event.key) : undefined;
      if (month) void read(month, true);
    });
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [enabled, owner, list]);

  const refresh = useCallback(() => {
    for (const month of list ? list.split(',') : []) syncEngine.fetchResource(eventsKey(month)).catch(() => undefined);
  }, [list]);

  const current = months.map((month) => entries[`${owner}|${month}`]);
  return {
    loaded: current.flatMap((entry) => (entry?.data ? [entry.data] : [])),
    loading: enabled && current.some((entry) => !entry?.data && !entry?.settled),
    /** Some months couldn't be fetched and aren't on the phone (e.g. offline). */
    incomplete: current.some((entry) => entry?.settled && !entry.data),
    refresh,
  };
}
