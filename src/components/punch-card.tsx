import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ActivityIndicator, Button, Icon, Text } from 'react-native-paper';

import { StatusPill } from '@/components/ui';
import { formatDuration, formatMinutes, formatTime, secondsSince } from '@/lib/dates';
import type { OutboxPunch } from '@/lib/punch-outbox';
import type { AttendanceDay, Shift } from '@/lib/types';
import { radius, spacing, useAppColors } from '@/theme';

/** How long an org with no shifts configured is expected to work, for the progress bar. */
const DEFAULT_WORKDAY_MINUTES = 9 * 60;

export function PunchCard({
  day,
  shift,
  busy,
  onPunch,
  pendingCount = 0,
  failed = [],
  onSyncNow,
  onDismissFailed,
}: {
  day: AttendanceDay | null;
  shift?: Shift | null;
  busy: boolean;
  onPunch: () => void;
  /** Punches saved on this device that haven't reached the server yet. */
  pendingCount?: number;
  /** Punches the server refused; shown until dismissed. */
  failed?: OutboxPunch[];
  onSyncNow?: () => void;
  onDismissFailed?: (clientId: string) => void;
}) {
  const colors = useAppColors();
  const openSince = day?.openSince ?? null;
  const isOpen = Boolean(openSince);
  const [, setTick] = useState(0);

  useEffect(() => {
    if (!openSince) return;
    const timer = setInterval(() => setTick((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, [openSince]);

  const live = openSince ? formatDuration(secondsSince(openSince)) : null;
  const workdayMinutes = shift?.minutes ?? DEFAULT_WORKDAY_MINUTES;
  const workedSeconds = (day?.workedMinutes ?? 0) * 60 + (openSince ? secondsSince(openSince) : 0);
  const progress = Math.min(1, workedSeconds / (workdayMinutes * 60));
  const primary = openSince
    ? 'Check out'
    : day?.checkOut
      ? 'Check in again'
      : 'Check in';

  return (
    <View style={[styles.card, { backgroundColor: colors.brand }]}>
      <View style={styles.topRow}>
        <View style={[styles.badge, { borderColor: colors.onBrand }]}>
          <Icon source={isOpen ? 'record-circle' : 'clock-outline'} size={16} color={colors.onBrand} />
          <Text variant="labelMedium" style={{ color: colors.onBrand }}>
            {isOpen ? 'On the clock' : day?.checkOut ? 'Day closed' : 'Not checked in'}
          </Text>
        </View>
        {day?.workMode ? <StatusPill status={day.workMode} /> : null}
      </View>

      <Text variant="labelMedium" style={[styles.caption, { color: colors.onBrand }]}>
        {isOpen ? 'Working for' : 'Worked today'}
      </Text>
      <Text variant="displaySmall" style={[styles.timer, { color: colors.onBrand }]} adjustsFontSizeToFit numberOfLines={1}>
        {live ?? formatMinutes(day?.workedMinutes ?? 0)}
      </Text>
      <Text variant="bodySmall" style={[styles.meta, { color: colors.onBrand }]}>
        {day?.checkIn ? `In ${formatTime(day.checkIn)}` : 'No punch yet'}
        {day?.checkOut ? `  ·  Out ${formatTime(day.checkOut)}` : ''}
      </Text>

      <View style={styles.progressRow}>
        <View style={[styles.track, { backgroundColor: `${colors.onBrand}2e` }]}>
          <View style={[styles.fill, { backgroundColor: colors.onBrand, width: `${progress * 100}%` }]} />
        </View>
        <Text variant="labelSmall" style={[styles.progressLabel, { color: colors.onBrand }]}>
          {shift ? `${shift.name} ${shift.startTime}–${shift.endTime}` : 'No shift set'}
        </Text>
      </View>

      <Button
        mode="contained"
        onPress={onPunch}
        disabled={busy}
        buttonColor={colors.onBrand}
        textColor={colors.brand}
        style={styles.button}
        contentStyle={{ height: 48 }}
        icon={isOpen ? 'logout' : 'login'}
      >
        {busy ? 'Saving…' : primary}
      </Button>

      {busy ? <ActivityIndicator size={16} color={colors.onBrand} style={{ marginTop: 10 }} /> : null}
      {pendingCount > 0 ? (
        <View style={[styles.syncRow, { borderColor: colors.onBrand }]}>
          <Icon source="cloud-upload-outline" size={16} color={colors.onBrand} />
          <Text variant="labelMedium" style={{ color: colors.onBrand, flex: 1 }}>
            {pendingCount === 1 ? '1 punch saved on this phone, waiting to sync' : `${pendingCount} punches saved on this phone, waiting to sync`}
          </Text>
          {onSyncNow ? (
            <Button compact mode="text" textColor={colors.onBrand} onPress={onSyncNow} style={{ minWidth: 0 }}>
              Sync now
            </Button>
          ) : null}
        </View>
      ) : null}
      {failed.map((item) => (
        <View key={item.clientId} style={[styles.syncRow, { borderColor: colors.onBrand }]}>
          <Icon source="alert-circle-outline" size={16} color={colors.onBrand} />
          <Text variant="labelMedium" style={{ color: colors.onBrand, flex: 1 }}>
            {`${item.action === 'check-in' ? 'Check-in' : 'Check-out'} at ${formatTime(item.occurredAt)} wasn't accepted: ${item.lastError ?? 'rejected'}. Use Regularize to fix the day.`}
          </Text>
          {onDismissFailed ? (
            <Button compact mode="text" textColor={colors.onBrand} onPress={() => onDismissFailed(item.clientId)} style={{ minWidth: 0 }}>
              Dismiss
            </Button>
          ) : null}
        </View>
      ))}
      <Text variant="labelSmall" style={[styles.footnote, { color: colors.onBrand }]}>
        Your location decides office or remote. No location means remote.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.xl,
    padding: spacing.xl,
    marginTop: spacing.sm,
    overflow: 'hidden',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  caption: { marginTop: spacing.lg, opacity: 0.86 },
  timer: { marginTop: 2 },
  meta: { marginTop: 2, opacity: 0.86 },
  progressRow: { marginTop: spacing.md, gap: 6 },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
  progressLabel: { opacity: 0.82 },
  button: { marginTop: spacing.lg, borderRadius: radius.md },
  footnote: { marginTop: 10, opacity: 0.86 },
  syncRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.md,
    paddingLeft: spacing.md,
    paddingVertical: 4,
    borderWidth: 1,
    borderRadius: radius.md,
  },
});
