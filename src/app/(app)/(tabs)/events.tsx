import { useState } from 'react';
import { Alert as RNAlert, View } from 'react-native';
import { Icon, IconButton, Text } from 'react-native-paper';

import { AnnouncementPost, CelebrationPost } from '@/components/events/feed-post';
import { PostForm } from '@/components/events/post-form';
import { TagDialog } from '@/components/events/tag-dialog';
import { useToast } from '@/components/toast';
import { Card, EmptyState, ErrorState, Header, Loader, Notice, Row, Screen, SecondaryButton } from '@/components/ui';
import { eventsKey, useEventMonths } from '@/hooks/use-event-months';
import { useLocalQuery } from '@/hooks/use-local-query';
import { useMe } from '@/hooks/use-me';
import { useOnlineApi } from '@/hooks/use-online-api';
import { errorMessage } from '@/lib/api';
import { currentMonth, monthLabel, shiftMonth, todayIso } from '@/lib/dates';
import { buildEventFeed, monthsBack } from '@/lib/event-feed';
import type { EventAnnouncement, EventsMonth } from '@/lib/types';
import { spacing, useAppColors } from '@/theme';

/** Months of celebrations added at a time, and how far back the feed goes (same as the web). */
const PAGE_MONTHS = 3;
const MAX_MONTHS = 12;

export default function EventsScreen() {
  const colors = useAppColors();
  const api = useOnlineApi();
  const toast = useToast();
  const { employeeId } = useMe();
  const enabled = Boolean(employeeId);
  const thisMonth = currentMonth();
  const today = todayIso();
  const [monthCount, setMonthCount] = useState(PAGE_MONTHS);
  const [composing, setComposing] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [managingTags, setManagingTags] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Announcements, tags and permissions are read from this month only; earlier months add celebrations.
  const events = useLocalQuery<EventsMonth>(eventsKey(thisMonth), { enabled });
  const older = useEventMonths(monthsBack(shiftMonth(thisMonth, -1), monthCount - 1), enabled);
  const invalidates = [eventsKey(thisMonth)];
  const data = events.data;

  const hasOlder = monthCount < MAX_MONTHS;
  const sinceMonth = shiftMonth(thisMonth, 1 - monthCount);
  const posts = data
    ? buildEventFeed({
        celebrations: [data, ...older.loaded].flatMap((month) => [...month.birthdays, ...month.anniversaries]),
        announcements: data.announcements,
        today,
        sinceMonth: hasOlder ? sinceMonth : null,
      })
    : [];

  function confirmDelete(item: EventAnnouncement) {
    RNAlert.alert('Delete this post?', `“${item.title}” will be removed for everyone.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => void remove(item) },
    ]);
  }

  async function remove(item: EventAnnouncement) {
    setDeleting(true);
    try {
      await api(`/api/events/${item.id}`, { method: 'DELETE', invalidates });
      toast.success('Post deleted');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Screen
      scroll
      bottomInset={120}
      refreshing={events.refreshing}
      onRefresh={() => {
        events.refresh();
        older.refresh();
      }}
    >
      <Header
        title="Events"
        right={
          data?.canPost ? (
            <IconButton icon="tag-multiple-outline" accessibilityLabel="Manage tags" onPress={() => setManagingTags(true)} />
          ) : null
        }
      />

      {events.loading && !data ? <Loader label="Loading events…" /> : null}
      {events.error ? <ErrorState error={events.error} onRetry={events.reload} /> : null}

      {data ? (
        <View style={{ gap: spacing.md }}>
          {data.canPost ? (
            composing ? (
              <PostForm tags={data.tags} invalidates={invalidates} onClose={() => setComposing(false)} />
            ) : (
              <Card onPress={() => setComposing(true)}>
                <Row gap={spacing.md}>
                  <Icon source="pencil-outline" size={18} color={colors.ink3} />
                  <Text variant="bodyMedium" style={{ color: colors.ink3 }}>
                    Share an update with everyone
                  </Text>
                </Row>
              </Card>
            )
          ) : null}

          {posts.map((post) =>
            post.kind === 'celebration' ? (
              <CelebrationPost key={post.key} celebration={post.celebration} today={today} tags={data.tags} />
            ) : editingId === post.announcement.id ? (
              <PostForm
                key={post.key}
                tags={data.tags}
                editing={post.announcement}
                invalidates={invalidates}
                onClose={() => setEditingId(null)}
              />
            ) : (
              <AnnouncementPost
                key={post.key}
                announcement={post.announcement}
                day={post.day}
                today={today}
                canManage={data.canPost}
                busy={deleting}
                onEdit={() => setEditingId(post.announcement.id)}
                onDelete={() => confirmDelete(post.announcement)}
              />
            ),
          )}

          {posts.length === 0 && !older.loading ? (
            <Card>
              <EmptyState
                icon="party-popper"
                title="No posts yet"
                message="Birthdays, work anniversaries and company updates appear here on the day."
              />
            </Card>
          ) : null}

          {older.incomplete ? (
            <Notice kind="warning">Some earlier birthdays and anniversaries couldn&apos;t be loaded. Pull down to try again.</Notice>
          ) : null}

          {hasOlder ? (
            <SecondaryButton disabled={older.loading} onPress={() => setMonthCount((count) => count + PAGE_MONTHS)}>
              {older.loading ? 'Loading…' : 'Show earlier posts'}
            </SecondaryButton>
          ) : null}
          <Text variant="bodySmall" style={{ color: colors.ink3, textAlign: 'center' }}>
            {hasOlder ? `Showing posts since ${monthLabel(sinceMonth)}` : "That's everything from the past year"}
          </Text>

          <TagDialog visible={managingTags} onClose={() => setManagingTags(false)} tags={data.tags} invalidates={invalidates} />
        </View>
      ) : null}
    </Screen>
  );
}
