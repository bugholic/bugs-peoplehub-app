import { router } from 'expo-router';
import * as Location from 'expo-location';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Icon, Snackbar, Text } from 'react-native-paper';

import { Avatar } from '@/components/avatar';
import { CalendarCard } from '@/components/calendar-card';
import { PunchCard } from '@/components/punch-card';
import { Card, ErrorState, Header, Loader, Row, Screen, SectionTitle, StatTile } from '@/components/ui';
import { useApi } from '@/hooks/use-api';
import { useAsync } from '@/hooks/use-async';
import { useMe } from '@/hooks/use-me';
import { errorMessage } from '@/lib/api';
import { currentMonth, formatDate, formatMinutes, greeting, todayIso, yearNow } from '@/lib/dates';
import type { AttendanceLog, AttendanceMonth, CalendarFeed, Holiday, LeaveBalances, Me } from '@/lib/types';
import { useAppColors, radius, spacing } from '@/theme';

export default function HomeScreen() {
  const colors = useAppColors();
  const { employee, session, loading, error, refresh: refreshMe } = useMe();
  const api = useApi();
  const employeeId = session?.employeeId;
  const month = currentMonth();
  const today = todayIso();

  const attendance = useAsync(
    (signal) => api<AttendanceMonth>(`/api/attendance?month=${month}`, { signal }),
    [api, employeeId, month],
    { enabled: Boolean(employeeId) },
  );
  const balances = useAsync(
    (signal) => api<LeaveBalances>(`/api/leave/balances?year=${yearNow()}`, { signal }),
    [api, employeeId],
    { enabled: Boolean(employeeId) },
  );
  const holidays = useAsync(
    (signal) => api<{ items: Holiday[] }>(`/api/holidays?year=${yearNow()}`, { signal }),
    [api, employeeId],
    { enabled: Boolean(employeeId) },
  );

  const calendar = useAsync((signal) => api<CalendarFeed>('/api/calendar', { signal }), [api, employeeId], {
    enabled: Boolean(employeeId),
  });

  const [punching, setPunching] = useState(false);
  const [snack, setSnack] = useState<string | null>(null);

  const todayDay = attendance.data?.days.find((day) => day.date === today) ?? null;
  const isOpen = Boolean(todayDay?.openSince);

  const upcoming = useMemo(
    () =>
      (holidays.data?.items ?? [])
        .filter((holiday) => holiday.date >= today)
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(0, 3),
    [holidays.data, today],
  );

  async function punch() {
    const snapshot = attendance.data;
    const nowIso = new Date().toISOString();
    setPunching(true);

    if (snapshot) {
      attendance.mutate((current) =>
        current
          ? {
              ...current,
              days: current.days.map((day) => {
                if (day.date !== today) return day;
                if (isOpen) {
                  return {
                    ...day,
                    status: 'PRESENT',
                    checkIn: day.checkIn ?? nowIso,
                    checkOut: nowIso,
                    openSince: null,
                    workedMinutes:
                      day.workedMinutes +
                      (day.openSince
                        ? Math.max(0, Math.round((Date.now() - new Date(day.openSince).getTime()) / 60000))
                        : 0),
                  };
                }
                return { ...day, status: 'PRESENT', checkIn: day.checkIn ?? nowIso, openSince: nowIso };
              }),
            }
          : current,
      );
    }

    try {
      let body: { latitude: number; longitude: number; accuracy?: number } | undefined;
      try {
        const permission = await Location.requestForegroundPermissionsAsync();
        if (permission.status === 'granted') {
          const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
          body = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy: position.coords.accuracy ?? undefined,
          };
        }
      } catch {
        body = undefined;
      }

      const log = await api<AttendanceLog>(isOpen ? '/api/attendance/check-out' : '/api/attendance/check-in', {
        method: 'POST',
        body,
      });

      attendance.mutate((current) =>
        current
          ? {
              ...current,
              days: current.days.map((day) =>
                day.date === today
                  ? {
                      ...day,
                      status: 'PRESENT',
                      checkIn: log.checkIn,
                      checkOut: log.checkOut,
                      workedMinutes: log.workedMinutes,
                      workMode: log.workMode,
                      openSince: log.openSince,
                      sessions: log.sessions,
                      remoteStatus: log.remoteRequest?.status ?? day.remoteStatus,
                    }
                  : day,
              ),
            }
          : current,
      );
      if (!snapshot) attendance.reload();
      setSnack(isOpen ? 'Checked out. Have a good one.' : 'Checked in. Timer is running.');
    } catch (err) {
      attendance.mutate(() => snapshot);
      setSnack(errorMessage(err));
    } finally {
      setPunching(false);
    }
  }

  if (loading && !employee) return <Screen><Loader label="Loading your workspace…" /></Screen>;
  if (error && !employee) {
    return (
      <Screen>
        <ErrorState error={error} onRetry={refreshMe} />
      </Screen>
    );
  }

  const name = employee ? `${employee.firstName} ${employee.lastName}`.trim() : 'there';
  const refreshing =
    attendance.refreshing || balances.refreshing || holidays.refreshing || (loading && Boolean(employee));

  return (
    <Screen
      scroll
      refreshing={refreshing}
      onRefresh={() => {
        attendance.refresh();
        balances.refresh();
        holidays.refresh();
        calendar.refresh();
        refreshMe();
      }}
      bottomInset={120}
    >
      <Header
        eyebrow={greeting()}
        title={name.split(' ')[0] ? `Hi, ${name.split(' ')[0]}` : 'Hi there'}
        subtitle={
          employee
            ? [employee.designation?.name, employee.department?.name, employee.empCode].filter(Boolean).join(' · ')
            : undefined
        }
        right={
          employee ? (
            <Avatar
              name={name}
              photoUrl={employee.photoUrl}
              size={48}
              onPress={() => router.push(`/employee/${employee.id}`)}
            />
          ) : undefined
        }
      />

      {!employee ? (
        <Card>
          <Text variant="titleSmall" style={{ color: colors.ink }}>
            No employee record yet
          </Text>
          <Text variant="bodySmall" style={{ color: colors.ink2, marginTop: 4 }}>
            Your Clerk account is signed in, but PeoplesHub could not match it to an employee. Ask an admin to add your
            email to the directory, then pull to refresh.
          </Text>
        </Card>
      ) : (
        <>
          <ProfileSummary
            employee={employee}
            calendarOff={calendar.data?.status === 'declined'}
            onShowCalendar={async () => {
              try {
                const next = await api<CalendarFeed>('/api/calendar/preference', { method: 'PUT', body: { enabled: true } });
                calendar.mutate(() => next);
              } catch (err) {
                setSnack(errorMessage(err));
              }
            }}
          />

          <PunchCard day={todayDay} busy={punching} onPunch={punch} />

          {calendar.data && calendar.data.status !== 'declined' ? (
            <>
              <SectionTitle>Upcoming events</SectionTitle>
              <CalendarCard calendar={calendar} />
            </>
          ) : null}

          <SectionTitle>Quick actions</SectionTitle>
          <Row gap={spacing.md}>
            <QuickAction icon="beach" label="Apply leave" onPress={() => router.push('/leave/apply')} />
            <QuickAction
              icon="calendar-edit"
              label="Regularize"
              onPress={() => router.push('/attendance/regularize')}
            />
          </Row>
          <Row gap={spacing.md} style={{ marginTop: spacing.md }}>
            <QuickAction icon="account-group-outline" label="Directory" onPress={() => router.push('/people')} />
            <QuickAction icon="sitemap-outline" label="Org chart" onPress={() => router.push('/org-chart')} />
          </Row>

          <SectionTitle>This month</SectionTitle>
          {attendance.error ? (
            <Card>
              <Text variant="bodySmall" style={{ color: colors.ink2 }}>
                {errorMessage(attendance.error)}
              </Text>
            </Card>
          ) : (
            <Row gap={spacing.md}>
              <StatTile
                label="Present"
                value={String(attendance.data?.summary.present ?? 0)}
                icon="check-decagram-outline"
                tone="green"
              />
              <StatTile label="Leave" value={String(attendance.data?.summary.leave ?? 0)} icon="beach" tone="brand" />
              <StatTile
                label="Worked"
                value={formatMinutes(attendance.data?.summary.workedMinutes ?? 0)}
                icon="timer-outline"
                tone="amber"
              />
            </Row>
          )}

          <SectionTitle
            action={
              <Text variant="labelMedium" style={{ color: colors.brandInk }} onPress={() => router.push('/leave')}>
                All balances
              </Text>
            }
          >
            Leave balances
          </SectionTitle>
          {balances.data ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.md }}>
              {balances.data.balances.map((balance) => (
                <Card key={balance.leaveTypeId} style={styles.balanceCard}>
                  <View style={styles.balanceTop}>
                    <View style={[styles.codeChip, { backgroundColor: colors.brandSoft }]}>
                      <Text variant="labelSmall" style={{ color: colors.brandInk }}>
                        {balance.code}
                      </Text>
                    </View>
                    <Text variant="headlineSmall" style={{ color: colors.ink }}>
                      {balance.available}
                    </Text>
                  </View>
                  <Text variant="bodySmall" style={{ color: colors.ink2 }} numberOfLines={1}>
                    {balance.name}
                  </Text>
                  <Text variant="labelSmall" style={{ color: colors.ink3, marginTop: 2 }}>
                    of {balance.granted} days
                  </Text>
                </Card>
              ))}
            </ScrollView>
          ) : (
            <Card>
              <Text variant="bodySmall" style={{ color: colors.ink3 }}>
                No leave types configured yet.
              </Text>
            </Card>
          )}

          <SectionTitle
            action={
              <Text variant="labelMedium" style={{ color: colors.brandInk }} onPress={() => router.push('/holidays')}>
                Calendar
              </Text>
            }
          >
            Upcoming holidays
          </SectionTitle>
          <Card padded={false}>
            {upcoming.length === 0 ? (
              <Text variant="bodySmall" style={{ color: colors.ink3, padding: spacing.lg }}>
                No holidays left this year.
              </Text>
            ) : (
              upcoming.map((holiday, index) => (
                <View key={holiday.id}>
                  {index > 0 ? <View style={[styles.hairline, { backgroundColor: colors.line }]} /> : null}
                  <View style={styles.holidayRow}>
                    <View style={[styles.dateChip, { backgroundColor: colors.surface2 }]}>
                      <Text variant="labelSmall" style={{ color: colors.ink2 }}>
                        {formatDate(holiday.date).slice(0, 6)}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text variant="bodyLarge" style={{ color: colors.ink }}>
                        {holiday.name}
                      </Text>
                      <Text variant="labelSmall" style={{ color: colors.ink3, marginTop: 1 }}>
                        {holiday.location?.name ?? 'All locations'}
                      </Text>
                    </View>
                    <Icon source="party-popper" size={18} color={colors.ink3} />
                  </View>
                </View>
              ))
            )}
          </Card>
        </>
      )}

      <Snackbar visible={Boolean(snack)} onDismiss={() => setSnack(null)} duration={4000}>
        {snack}
      </Snackbar>
    </Screen>
  );
}

/** Basic info on the home screen: who you are and who you report to. */
function ProfileSummary({
  employee,
  calendarOff,
  onShowCalendar,
}: {
  employee: NonNullable<Me['employee']>;
  calendarOff: boolean;
  onShowCalendar: () => void;
}) {
  const colors = useAppColors();
  const manager = employee.reportingManager ?? null;
  return (
    <Card style={{ marginBottom: spacing.lg }}>
      <Text variant="labelSmall" style={{ color: colors.ink3 }}>
        REPORTING MANAGER
      </Text>
      {manager ? (
        <Row gap={spacing.md} style={{ marginTop: spacing.sm }}>
          <Avatar name={manager.name} photoUrl={manager.photoUrl} size={36} onPress={() => router.push(`/employee/${manager.id}`)} />
          <View style={{ flex: 1 }}>
            <Text variant="bodyLarge" style={{ color: colors.ink }} numberOfLines={1}>
              {manager.name}
            </Text>
            <Text variant="labelSmall" style={{ color: colors.ink3 }} numberOfLines={1}>
              {manager.designation ?? manager.email}
            </Text>
          </View>
        </Row>
      ) : (
        <Text variant="bodyMedium" style={{ color: colors.ink2, marginTop: 4 }}>
          Not assigned
        </Text>
      )}
      <View style={[styles.hairline, { backgroundColor: colors.line, marginLeft: 0, marginVertical: spacing.md }]} />
      <Row gap={spacing.lg} style={{ flexWrap: 'wrap' }}>
        <Text variant="labelMedium" style={{ color: colors.ink2 }}>
          {employee.email}
        </Text>
        {employee.location ? (
          <Text variant="labelMedium" style={{ color: colors.ink2 }}>
            {employee.location.name}
          </Text>
        ) : null}
        {employee.directReports ? (
          <Text variant="labelMedium" style={{ color: colors.brandInk }} onPress={() => router.push('/org-chart')}>
            {employee.directReports} direct {employee.directReports === 1 ? 'report' : 'reports'}
          </Text>
        ) : null}
        {calendarOff ? (
          <Text variant="labelMedium" style={{ color: colors.brandInk }} onPress={onShowCalendar}>
            Show my calendar
          </Text>
        ) : null}
      </Row>
    </Card>
  );
}

function QuickAction({ icon, label, onPress }: { icon: string; label: string; onPress: () => void }) {
  const colors = useAppColors();
  return (
    <Card onPress={onPress} style={{ flex: 1 }} padded={false}>
      <View style={{ padding: spacing.lg, gap: spacing.sm }}>
        <View style={[styles.actionIcon, { backgroundColor: colors.surface2 }]}>
          <Icon source={icon} size={20} color={colors.brandInk} />
        </View>
        <Text variant="labelLarge" style={{ color: colors.ink }}>
          {label}
        </Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  balanceCard: { width: 148 },
  balanceTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  codeChip: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill },
  actionIcon: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  holidayRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg },
  dateChip: { paddingHorizontal: 8, paddingVertical: 6, borderRadius: 10, minWidth: 58, alignItems: 'center' },
  hairline: { height: StyleSheet.hairlineWidth, marginLeft: spacing.lg },
});
