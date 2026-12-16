import { todayIso } from '@/lib/dates';
import type { OutboxPunch } from '@/lib/punch-outbox';
import type { AttendanceDay } from '@/lib/types';

/**
 * Today's attendance as the server last reported it, with the punches still waiting in the outbox applied on top,
 * so the punch card, timer and button state are right while offline and across app restarts.
 * Once a punch syncs it leaves the outbox and the server's own numbers take over.
 */
export function applyPendingPunches(day: AttendanceDay | null, pending: OutboxPunch[]): AttendanceDay | null {
  if (!day) return day;
  let next = day;
  for (const punch of pending) {
    if (punch.status !== 'pending') continue;
    if (todayIso(new Date(punch.occurredAt)) !== day.date) continue;

    if (punch.action === 'check-in') {
      next = {
        ...next,
        status: 'PRESENT',
        checkIn: next.checkIn ?? punch.occurredAt,
        openSince: punch.occurredAt,
      };
    } else if (next.openSince) {
      const minutes = Math.max(
        0,
        Math.round((new Date(punch.occurredAt).getTime() - new Date(next.openSince).getTime()) / 60000),
      );
      next = {
        ...next,
        status: 'PRESENT',
        checkOut: punch.occurredAt,
        openSince: null,
        workedMinutes: next.workedMinutes + minutes,
      };
    }
  }
  return next;
}
