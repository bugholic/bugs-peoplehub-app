import { dateToIso, formatDate, isoToDate, shiftMonth, todayIso } from '@/lib/dates';
import type { AnniversaryEvent, BirthdayEvent, EventAnnouncement } from '@/lib/types';

/**
 * The Events feed: birthdays, work anniversaries and announcements in one list, newest first. Mirrors
 * peoplehub/src/lib/event-feed.ts, where the tests are. Celebrations become posts on the day itself, so
 * nothing dated after `today` is included.
 */

export type Celebration = BirthdayEvent | AnniversaryEvent;

export type FeedPost =
  | { key: string; day: string; kind: 'announcement'; announcement: EventAnnouncement }
  | { key: string; day: string; kind: 'celebration'; celebration: Celebration };

/** `count` months ending with `last`, newest first. */
export function monthsBack(last: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => shiftMonth(last, -i));
}

export function buildEventFeed({
  celebrations,
  announcements,
  today,
  sinceMonth,
}: {
  celebrations: Celebration[];
  announcements: EventAnnouncement[];
  today: string;
  /** Oldest `YYYY-MM` whose celebrations are loaded; older announcements wait for it. Null shows them all. */
  sinceMonth: string | null;
}): FeedPost[] {
  const posts: FeedPost[] = [];
  for (const announcement of announcements) {
    const day = todayIso(new Date(announcement.createdAt));
    if (sinceMonth && day.slice(0, 7) < sinceMonth) continue;
    posts.push({ key: `announcement-${announcement.id}`, day, kind: 'announcement', announcement });
  }
  for (const celebration of celebrations) {
    if (celebration.date > today) continue;
    const key = `${celebration.kind}-${celebration.id}-${celebration.date}`;
    posts.push({ key, day: celebration.date, kind: 'celebration', celebration });
  }
  return posts.sort(comparePosts);
}

/** Newest day first; within a day, announcements (newest first) come before celebrations (by name). */
function comparePosts(a: FeedPost, b: FeedPost): number {
  if (a.day !== b.day) return a.day < b.day ? 1 : -1;
  if (a.kind === 'announcement' && b.kind === 'announcement') {
    return b.announcement.createdAt.localeCompare(a.announcement.createdAt);
  }
  if (a.kind === 'announcement') return -1;
  if (b.kind === 'announcement') return 1;
  return a.celebration.name.localeCompare(b.celebration.name) || a.key.localeCompare(b.key);
}

export function postDayLabel(day: string, today: string): string {
  if (day === today) return 'Today';
  const yesterday = isoToDate(today);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  return day === dateToIso(yesterday) ? 'Yesterday' : formatDate(day);
}
