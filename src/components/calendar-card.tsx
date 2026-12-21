import { useUser } from '@clerk/expo';
import * as AuthSession from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { Button, Icon, Text } from 'react-native-paper';

import { Card, Divider, Row } from '@/components/ui';
import { useOnlineApi } from '@/hooks/use-online-api';
import type { AsyncState } from '@/hooks/use-async';
import { errorMessage } from '@/lib/api';
import { clerkMessage } from '@/lib/clerk-errors';
import { formatTime, todayIso } from '@/lib/dates';
import type { CalendarEvent, CalendarFeed } from '@/lib/types';
import { useAppColors, radius, spacing } from '@/theme';

const GOOGLE_CALENDAR_SCOPE = 'https://www.googleapis.com/auth/calendar.events.readonly';


/**
 * Optional "Upcoming events" card on the home screen. Asks first: nothing is requested
 * from Google until the person taps Allow; then Google's consent screen (through Clerk's
 * incremental authorization on their Google account) grants read-only calendar access.
 */
export function CalendarCard({ calendar }: { calendar: AsyncState<CalendarFeed> }) {
  const colors = useAppColors();
  const api = useOnlineApi();
  const { user } = useUser();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const feed = calendar.data;

  async function setPreference(enabled: boolean) {
    const next = await api<CalendarFeed>('/api/calendar/preference', { method: 'PUT', body: { enabled } });
    calendar.mutate(() => next);
    return next;
  }

  async function connect() {
    setBusy(true);
    setError(null);
    try {
      const next = await setPreference(true);
      if (next.status !== 'needs_permission') return;
      if (!user) throw new Error('Not signed in');
      // Same redirect as Google sign-in (already allowed in Clerk); src/app/sso-callback.tsx catches stray deep links.
      const redirectUrl = AuthSession.makeRedirectUri({ path: 'sso-callback' });
      const scope = next.scope || GOOGLE_CALENDAR_SCOPE;
      const google = user.externalAccounts.find((account) => account.provider === 'google');
      const account = google
        ? await google.reauthorize({ additionalScopes: [scope], redirectUrl })
        : await user.createExternalAccount({ strategy: 'oauth_google', additionalScopes: [scope], redirectUrl });
      const url = account.verification?.externalVerificationRedirectURL?.toString();
      if (url) {
        const result = await WebBrowser.openAuthSessionAsync(url, redirectUrl);
        if (result.type !== 'success') return; // closed the browser: keep asking
        await user.reload();
      }
      calendar.reload();
    } catch (err) {
      setError(clerkMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function decline() {
    setBusy(true);
    setError(null);
    try {
      await setPreference(false);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  if (!feed || feed.status === 'declined') return null;

  return (
    <Card>
      {feed.status === 'not_asked' ? (
        <View style={{ gap: spacing.md }}>
          <Row gap={spacing.md} style={{ alignItems: 'flex-start' }}>
            <View style={[styles.icon, { backgroundColor: colors.brandSoft }]}>
              <Icon source="calendar-month-outline" size={20} color={colors.brandInk} />
            </View>
            <View style={{ flex: 1 }}>
              <Text variant="titleSmall" style={{ color: colors.ink }}>
                Show your calendar here?
              </Text>
              <Text variant="bodySmall" style={{ color: colors.ink2, marginTop: 2 }}>
                Optional. If you allow it, PeoplesHub reads your Google Calendar (read-only) to list your meetings for the
                next 7 days. Nothing is saved, and you can turn it off any time.
              </Text>
            </View>
          </Row>
          <Row gap={spacing.sm} style={{ justifyContent: 'flex-end' }}>
            <Button mode="text" onPress={decline} disabled={busy}>
              Not now
            </Button>
            <Button mode="contained" onPress={connect} loading={busy} disabled={busy}>
              Allow access
            </Button>
          </Row>
        </View>
      ) : null}

      {feed.status === 'needs_permission' ? (
        <View style={{ gap: spacing.sm }}>
          <Text variant="bodySmall" style={{ color: colors.ink2 }}>
            PeoplesHub needs permission from Google to read your calendar
            {feed.accountEmail ? ` (${feed.accountEmail})` : ''}.
          </Text>
          <Row gap={spacing.sm} style={{ justifyContent: 'flex-end' }}>
            <Button mode="text" onPress={decline} disabled={busy}>
              Turn off
            </Button>
            <Button mode="contained" onPress={connect} loading={busy} disabled={busy}>
              Grant access
            </Button>
          </Row>
        </View>
      ) : null}

      {feed.status === 'error' ? (
        <Row gap={spacing.sm}>
          <Text variant="bodySmall" style={{ color: colors.ink2, flex: 1 }}>
            {feed.message ?? "Couldn't load your calendar."}
          </Text>
          <Button mode="text" onPress={calendar.reload}>
            Retry
          </Button>
        </Row>
      ) : null}

      {feed.status === 'connected' ? <EventList events={feed.events} onTurnOff={decline} busy={busy} /> : null}

      {error ? (
        <Text variant="bodySmall" style={{ color: colors.bad, marginTop: spacing.sm }}>
          {error}
        </Text>
      ) : null}
    </Card>
  );
}

function EventList({ events, onTurnOff, busy }: { events: CalendarEvent[]; onTurnOff: () => void; busy: boolean }) {
  const colors = useAppColors();
  return (
    <View>
      {events.length === 0 ? (
        <Text variant="bodySmall" style={{ color: colors.ink3 }}>
          Nothing on your calendar for the next 7 days.
        </Text>
      ) : (
        events.map((event, index) => (
          <View key={event.id}>
            {index > 0 ? <Divider /> : null}
            <Row gap={spacing.md} style={styles.event}>
              <View style={{ width: 86 }}>
                <Text variant="labelSmall" style={{ color: colors.ink3 }}>
                  {dayLabel(event)}
                </Text>
                <Text variant="labelMedium" style={{ color: colors.ink2 }}>
                  {event.allDay ? 'All day' : formatTime(event.start)}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text
                  variant="bodyMedium"
                  style={{ color: colors.ink }}
                  numberOfLines={1}
                  onPress={event.htmlLink ? () => Linking.openURL(event.htmlLink!) : undefined}
                >
                  {event.title}
                </Text>
                {event.location ? (
                  <Text variant="labelSmall" style={{ color: colors.ink3 }} numberOfLines={1}>
                    {event.location}
                  </Text>
                ) : null}
              </View>
              {event.meetingUrl ? (
                <Button compact mode="contained-tonal" onPress={() => Linking.openURL(event.meetingUrl!)}>
                  Join
                </Button>
              ) : null}
            </Row>
          </View>
        ))
      )}
      <Button mode="text" compact onPress={onTurnOff} disabled={busy} style={{ alignSelf: 'flex-end', marginTop: spacing.xs }}>
        Turn off calendar
      </Button>
    </View>
  );
}

function dayLabel(event: CalendarEvent) {
  const day = event.allDay ? event.start.slice(0, 10) : todayIso(new Date(event.start));
  if (day === todayIso()) return 'Today';
  if (day === todayIso(new Date(Date.now() + 86_400_000))) return 'Tomorrow';
  return new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(
    new Date(`${day}T00:00:00Z`),
  );
}

const styles = StyleSheet.create({
  icon: { width: 38, height: 38, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  event: { paddingVertical: spacing.sm, alignItems: 'center' },
});
