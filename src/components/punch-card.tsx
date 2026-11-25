import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ActivityIndicator, Button, Icon, Text } from 'react-native-paper';

import { StatusPill } from '@/components/ui';
import { formatDuration, formatMinutes, formatTime, secondsSince } from '@/lib/dates';
import type { AttendanceDay } from '@/lib/types';
import { radius, spacing } from '@/theme';

export function PunchCard({
  day,
  busy,
  onPunch,
}: {
  day: AttendanceDay | null;
  busy: boolean;
  onPunch: () => void;
}) {
  const openSince = day?.openSince ?? null;
  const isOpen = Boolean(openSince);
  const [, setTick] = useState(0);

  useEffect(() => {
    if (!openSince) return;
    const timer = setInterval(() => setTick((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, [openSince]);

  const live = openSince ? formatDuration(secondsSince(openSince)) : null;
  const primary = openSince
    ? 'Check out'
    : day?.checkOut
      ? 'Check in again'
      : 'Check in';

  return (
    <LinearGradient
      colors={['#4f46e5', '#312e81', '#1e1b4b']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.card}
    >
      <View style={styles.topRow}>
        <View style={styles.badge}>
          <Icon source={isOpen ? 'record-circle' : 'clock-outline'} size={16} color="#ffffff" />
          <Text variant="labelMedium" style={styles.badgeText}>
            {isOpen ? 'On the clock' : day?.checkOut ? 'Day closed' : 'Not checked in'}
          </Text>
        </View>
        {day?.workMode ? <StatusPill status={day.workMode} /> : null}
      </View>

      <Text variant="labelMedium" style={styles.caption}>
        {isOpen ? 'Working for' : 'Worked today'}
      </Text>
      <Text variant="displaySmall" style={styles.timer} adjustsFontSizeToFit numberOfLines={1}>
        {live ?? formatMinutes(day?.workedMinutes ?? 0)}
      </Text>
      <Text variant="bodySmall" style={styles.meta}>
        {day?.checkIn ? `In ${formatTime(day.checkIn)}` : 'No punch yet'}
        {day?.checkOut ? `  ·  Out ${formatTime(day.checkOut)}` : ''}
      </Text>

      <Button
        mode="contained"
        onPress={onPunch}
        disabled={busy}
        buttonColor="#ffffff"
        textColor="#3730a3"
        style={styles.button}
        contentStyle={{ height: 48 }}
        icon={isOpen ? 'logout' : 'login'}
      >
        {busy ? 'Saving…' : primary}
      </Button>

      {busy ? <ActivityIndicator size={16} color="#c7c4ff" style={{ marginTop: 10 }} /> : null}
      <Text variant="labelSmall" style={styles.footnote}>
        Your location decides office or remote. No location means remote.
      </Text>
    </LinearGradient>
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
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  badgeText: { color: '#ffffff' },
  caption: { color: '#c7c4ff', marginTop: spacing.lg },
  timer: { color: '#ffffff', marginTop: 2 },
  meta: { color: '#d7d5ff', marginTop: 2 },
  button: { marginTop: spacing.lg, borderRadius: radius.md },
  footnote: { color: '#a5a2e8', marginTop: 10 },
});
