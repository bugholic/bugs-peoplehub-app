import { useOrganization } from '@clerk/expo';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Icon, Snackbar, Text } from 'react-native-paper';

import { Avatar } from '@/components/avatar';
import { CalendarCard } from '@/components/calendar-card';
import { HeroSheetScreen } from '@/components/hero';
import { PunchCard } from '@/components/punch-card';
import { Card, ErrorState, Loader, Row, Screen, SectionTitle, StatTile } from '@/components/ui';
import { useApi } from '@/hooks/use-api';
import { useAsync } from '@/hooks/use-async';
import { useMe } from '@/hooks/use-me';
import { errorMessage } from '@/lib/api';
import { currentMonth, formatDate, formatMinutes, formatTime, greeting, todayIso, yearNow } from '@/lib/dates';
import type {
  AttendanceLog,
  AttendanceMonth,
  CalendarFeed,
  DepartmentStatus,
  Holiday,
  LeaveBalances,
  PresenceMember,
  ReportsStatus,
} from '@/lib/types';
import { useAppColors, radius, spacing } from '@/theme';

export default function HomeScreen() {
  const colors = useAppColors();
  const { employee, session, organization, shift, loading, error, refresh: refreshMe } = useMe();
  const { organization: clerkOrg } = useOrganization();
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
  const department = useAsync(
    (signal) => api<DepartmentStatus>('/api/attendance/department', { signal }),
    [api, employeeId],
    { enabled: Boolean(employeeId) },
  );
  const reports = useAsync((signal) => api<ReportsStatus>('/api/attendance/reports', { signal }), [api, employeeId], {
    enabled: Boolean(employeeId) && Boolean(employee?.directReports),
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

  const team = useMemo(() => {
    const mine = reports.data?.members ?? [];
    if (mine.length > 0) return { members: mine, title: 'My team', subtitle: 'Your direct reports, right now' };
    const dept = department.data;
    return {
      members: dept?.members ?? [],
      title: dept?.department?.name ?? 'Your team',
      subtitle: 'Your department, right now',
    };
  }, [reports.data, department.data]);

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
      department.reload();
      reports.reload();
      setSnack(isOpen ? 'Checked out. Have a good one.' : 'Checked in. Timer is running.');
    } catch (err) {
      attendance.mutate(() => snapshot);
      setSnack(errorMessage(err));
    } finally {
      setPunching(false);
    }
  }

  async function showCalendar() {
    try {
      const next = await api<CalendarFeed>('/api/calendar/preference', { method: 'PUT', body: { enabled: true } });
      calendar.mutate(() => next);
    } catch (err) {
      setSnack(errorMessage(err));
    }
  }

  if (loading && !employee) {
    return (
      <Screen>
        <Loader label="Loading your workspace…" />
      </Screen>
    );
  }
  if (error && !employee) {
    return (
      <Screen>
        <ErrorState error={error} onRetry={refreshMe} />
      </Screen>
    );
  }

  const name = employee ? `${employee.firstName} ${employee.lastName}`.trim() : 'there';
  const first = name.split(' ')[0] || 'there';
  const refreshing =
    attendance.refreshing ||
    balances.refreshing ||
    holidays.refreshing ||
    calendar.refreshing ||
    department.refreshing ||
    reports.refreshing ||
    (loading && Boolean(employee));

  return (
    <HeroSheetScreen
      bannerUrl={organization?.bannerUrl}
      company={clerkOrg?.name ?? 'PeoplesHub'}
      greeting={greeting()}
      title={`Hi, ${first}`}
      subtitle={
        employee
          ? [employee.designation?.name, employee.department?.name, employee.empCode].filter(Boolean).join(' · ')
          : undefined
      }
      avatar={
        employee ? (
          <Avatar
            name={name}
            photoUrl={employee.photoUrl}
            size={48}
            onPress={() => router.push(`/employee/${employee.id}`)}
          />
        ) : undefined
      }
      refreshing={refreshing}
      onRefresh={() => {
        attendance.refresh();
        balances.refresh();
        holidays.refresh();
        calendar.refresh();
        department.refresh();
        reports.refresh();
        refreshMe();
      }}
      bottomInset={120}
    >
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
          <PunchCard day={todayDay} shift={shift} busy={punching} onPunch={punch} />

          <SectionTitle>Quick actions</SectionTitle>
          <Row gap={spacing.md}>
            <QuickAction icon="beach" label="Apply leave" onPress={() => router.push('/leave/apply')} />
            <QuickAction icon="calendar-edit" label="Regularize" onPress={() => router.push('/attendance/regularize')} />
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
            <>
              <Row gap={spacing.md}>
                <StatTile
                  label="Present"
                  value={String(attendance.data?.summary.present ?? 0)}
                  icon="check-decagram-outline"
                  tone="green"
                />
                <StatTile
                  label="Absent"
                  value={String(attendance.data?.summary.absent ?? 0)}
                  icon="close-octagon-outline"
                  tone="rose"
                />
              </Row>
              <Row gap={spacing.md} style={{ marginTop: spacing.md }}>
                <StatTile label="Leave" value={String(attendance.data?.summary.leave ?? 0)} icon="beach" tone="brand" />
                <StatTile
                  label="Worked"
                  value={formatMinutes(attendance.data?.summary.workedMinutes ?? 0)}
                  icon="timer-outline"
                  tone="amber"
                />
              </Row>
            </>
          )}

          <SectionTitle
            action={
              <Text variant="labelMedium" style={{ color: colors.brandInk }} onPress={() => router.push('/org-chart')}>
                View all
              </Text>
            }
          >
            {team.title}
          </SectionTitle>
          <TeamCard title={team.title} subtitle={team.subtitle} members={team.members} loading={department.loading} />

          {calendar.data && calendar.data.status !== 'declined' ? (
            <>
              <SectionTitle>Upcoming events</SectionTitle>
              <CalendarCard calendar={calendar} />
            </>
          ) : calendar.data?.status === 'declined' ? (
            <Card style={{ marginTop: spacing.lg }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <Text variant="titleSmall" style={{ color: colors.ink }}>
                    Your calendar is hidden
                  </Text>
                  <Text variant="bodySmall" style={{ color: colors.ink2, marginTop: 2 }}>
                    Show your Google Calendar meetings here.
                  </Text>
                </View>
                <Button mode="contained-tonal" compact onPress={showCalendar}>
                  Show
                </Button>
              </Row>
            </Card>
          ) : null}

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
    </HeroSheetScreen>
  );
}

const PRESENCE: Record<PresenceMember['status'], { label: string; tone: 'good' | 'warn' | 'muted' }> = {
  IN: { label: 'Checked in', tone: 'good' },
  OUT: { label: 'Checked out', tone: 'warn' },
  NOT_IN: { label: 'Not in yet', tone: 'muted' },
};

function TeamCard({
  title,
  subtitle,
  members,
  loading,
}: {
  title: string;
  subtitle: string;
  members: PresenceMember[];
  loading: boolean;
}) {
  const colors = useAppColors();
  const inCount = members.filter((member) => member.status === 'IN').length;

  return (
    <Card padded={false}>
      <View style={styles.teamHead}>
        <View style={{ flex: 1 }}>
          <Text variant="titleSmall" style={{ color: colors.ink }}>
            {title}
          </Text>
          <Text variant="labelSmall" style={{ color: colors.ink3, marginTop: 1 }}>
            {subtitle}
          </Text>
        </View>
        {members.length ? (
          <Text variant="labelSmall" style={{ color: colors.brandInk }}>
            {inCount} of {members.length} in
          </Text>
        ) : null}
      </View>
      {loading && members.length === 0 ? (
        <Text variant="bodySmall" style={{ color: colors.ink3, paddingHorizontal: spacing.lg, paddingBottom: spacing.lg }}>
          Loading…
        </Text>
      ) : members.length === 0 ? (
        <Text variant="bodySmall" style={{ color: colors.ink3, paddingHorizontal: spacing.lg, paddingBottom: spacing.lg }}>
          No one else here yet.
        </Text>
      ) : (
        members.map((member, index) => {
          const tone = PRESENCE[member.status];
          const dot = tone.tone === 'good' ? colors.good : tone.tone === 'warn' ? colors.warn : colors.ink3;
          return (
            <View key={member.id}>
              {index > 0 ? <View style={[styles.hairline, { backgroundColor: colors.line }]} /> : null}
              <Row gap={spacing.md} style={styles.presenceRow}>
                <Avatar name={member.name} photoUrl={member.photoUrl} size={36} onPress={() => router.push(`/employee/${member.id}`)} />
                <View style={{ flex: 1 }}>
                  <Text variant="bodyMedium" style={{ color: colors.ink }} numberOfLines={1}>
                    {member.name}
                  </Text>
                  <Text variant="labelSmall" style={{ color: colors.ink3 }} numberOfLines={1}>
                    {member.designation ?? tone.label}
                  </Text>
                </View>
                <Row gap={6}>
                  <View style={[styles.dot, { backgroundColor: dot }]} />
                  <Text variant="labelSmall" style={{ color: dot }}>
                    {member.status === 'IN' && member.since ? formatTime(member.since) : tone.label}
                  </Text>
                </Row>
              </Row>
            </View>
          );
        })
      )}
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
  teamHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg, paddingBottom: spacing.sm },
  presenceRow: { paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  dot: { width: 7, height: 7, borderRadius: 4 },
});
