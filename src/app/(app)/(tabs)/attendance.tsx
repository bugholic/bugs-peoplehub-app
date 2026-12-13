import { router } from 'expo-router';
import { useState } from 'react';
import { Share, StyleSheet, View } from 'react-native';
import { Button, Dialog, Portal, Snackbar, Text } from 'react-native-paper';

import { MonthSwitcher } from '@/components/month-switcher';
import {
  Card,
  Divider,
  EmptyState,
  ErrorState,
  Header,
  InfoRow,
  Loader,
  PrimaryButton,
  Row,
  Screen,
  SectionTitle,
  SegmentedControl,
  StatTile,
  StatusPill,
} from '@/components/ui';
import { useApi, useApiText } from '@/hooks/use-api';
import { useAsync } from '@/hooks/use-async';
import { useMe } from '@/hooks/use-me';
import { errorMessage } from '@/lib/api';
import {
  currentMonth,
  dayOfMonth,
  formatDate,
  formatDateLong,
  formatMinutes,
  formatTime,
  weekdayShort,
} from '@/lib/dates';
import type {
  AttendanceDay,
  AttendanceMonth,
  AttendanceReport,
  Regularization,
  RemoteRequest,
} from '@/lib/types';
import { useAppColors, radius, spacing } from '@/theme';

type Tab = 'mine' | 'regularize' | 'remote' | 'report';

export default function AttendanceScreen() {
  const colors = useAppColors();
  const { employeeId, isAdmin, isManager } = useMe();
  const api = useApi();
  const apiText = useApiText();

  const [tab, setTab] = useState<Tab>('mine');
  const [month, setMonth] = useState(currentMonth());
  const [regScope, setRegScope] = useState<'mine' | 'team'>('mine');
  const [remoteScope, setRemoteScope] = useState<'mine' | 'all'>('mine');
  const [selected, setSelected] = useState<AttendanceDay | null>(null);
  const [snack, setSnack] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);

  const attendance = useAsync(
    (signal) => api<AttendanceMonth>(`/api/attendance?month=${month}`, { signal }),
    [api, employeeId, month],
    { enabled: Boolean(employeeId) && tab === 'mine' },
  );

  const regularizations = useAsync(
    (signal) => api<{ items: Regularization[] }>(`/api/attendance/regularizations?scope=${regScope}`, { signal }),
    [api, employeeId, regScope],
    { enabled: Boolean(employeeId) && tab === 'regularize' },
  );

  const remote = useAsync(
    (signal) => api<{ items: RemoteRequest[] }>(`/api/attendance/remote-requests?scope=${remoteScope}`, { signal }),
    [api, employeeId, remoteScope],
    { enabled: Boolean(employeeId) && tab === 'remote' },
  );

  const report = useAsync(
    (signal) => api<AttendanceReport>(`/api/attendance/report?month=${month}`, { signal }),
    [api, employeeId, month],
    { enabled: Boolean(employeeId) && tab === 'report' && isManager },
  );

  const tabs: { value: Tab; label: string; icon: string }[] = [
    { value: 'mine', label: 'My month', icon: 'calendar-month-outline' },
    { value: 'regularize', label: 'Regularize', icon: 'calendar-edit' },
    { value: 'remote', label: 'Remote', icon: 'laptop' },
    ...(isManager ? [{ value: 'report' as Tab, label: 'Report', icon: 'chart-box-outline' }] : []),
  ];

  async function decide(kind: 'regularizations' | 'remote-requests', id: string, approve: boolean) {
    const status = approve ? 'APPROVED' : 'REJECTED';
    const path = `/api/attendance/${kind}/${id}/${approve ? 'approve' : 'reject'}`;
    if (kind === 'regularizations') {
      const snapshot = regularizations.data;
      regularizations.mutate((current) =>
        current
          ? { ...current, items: current.items.map((item) => (item.id === id ? { ...item, status } : item)) }
          : current,
      );
      try {
        const updated = await api<Regularization>(path, { method: 'POST', body: {} });
        regularizations.mutate((current) =>
          current ? { ...current, items: current.items.map((item) => (item.id === id ? updated : item)) } : current,
        );
        setSnack(approve ? 'Approved' : 'Rejected');
      } catch (err) {
        regularizations.mutate(() => snapshot);
        setSnack(errorMessage(err));
      }
    } else {
      const snapshot = remote.data;
      remote.mutate((current) =>
        current
          ? { ...current, items: current.items.map((item) => (item.id === id ? { ...item, status } : item)) }
          : current,
      );
      try {
        const updated = await api<RemoteRequest>(path, { method: 'POST', body: {} });
        remote.mutate((current) =>
          current ? { ...current, items: current.items.map((item) => (item.id === id ? updated : item)) } : current,
        );
        setSnack(approve ? 'Approved' : 'Rejected');
      } catch (err) {
        remote.mutate(() => snapshot);
        setSnack(errorMessage(err));
      }
    }
  }

  async function shareCsv() {
    setSharing(true);
    try {
      const csv = await apiText(`/api/attendance/report?month=${month}&format=csv`);
      await Share.share({ message: csv, title: `attendance-${month}.csv` });
    } catch (err) {
      setSnack(errorMessage(err));
    } finally {
      setSharing(false);
    }
  }

  return (
    <Screen scroll bottomInset={120}>
      <Header title="Attendance" subtitle="Punches, corrections and remote work" />

      <SegmentedControl value={tab} options={tabs} onChange={setTab} scrollable />

      {tab === 'mine' ? (
        <View style={{ marginTop: spacing.lg }}>
          <MonthSwitcher month={month} onChange={setMonth} />
          {attendance.loading && !attendance.data ? <Loader label="Loading month…" /> : null}
          {attendance.error ? <ErrorState error={attendance.error} onRetry={attendance.reload} /> : null}
          {attendance.data ? (
            <>
              <Row gap={spacing.md} style={{ marginTop: spacing.lg }}>
                <StatTile
                  label="Present"
                  value={String(attendance.data.summary.present)}
                  icon="check-decagram-outline"
                  tone="green"
                />
                <StatTile label="Absent" value={String(attendance.data.summary.absent)} icon="close-octagon-outline" tone="rose" />
              </Row>
              <Row gap={spacing.md} style={{ marginTop: spacing.md }}>
                <StatTile label="Leave" value={String(attendance.data.summary.leave)} icon="beach" tone="brand" />
                <StatTile
                  label="Worked"
                  value={formatMinutes(attendance.data.summary.workedMinutes)}
                  icon="timer-outline"
                  tone="amber"
                />
              </Row>

              <SectionTitle>Day by day</SectionTitle>
              <Card padded={false}>
                {attendance.data.days.map((day, index) => (
                  <View key={day.date}>
                    {index > 0 ? <Divider inset={spacing.lg} /> : null}
                    <Row
                      gap={spacing.md}
                      style={styles.dayRow}
                      align="center"
                    >
                      <View
                        style={[
                          styles.dayBadge,
                          { backgroundColor: day.status === 'PRESENT' ? colors.brandSoft : colors.surface2 },
                        ]}
                      >
                        <Text variant="titleSmall" style={{ color: colors.ink }}>
                          {dayOfMonth(day.date)}
                        </Text>
                        <Text variant="labelSmall" style={{ color: colors.ink3 }}>
                          {weekdayShort(day.date).slice(0, 2)}
                        </Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text variant="bodyMedium" style={{ color: colors.ink }}>
                          {formatDateLong(day.date)}
                        </Text>
                        <Text variant="labelSmall" style={{ color: colors.ink3, marginTop: 1 }}>
                          {day.checkIn
                            ? `${formatTime(day.checkIn)} – ${day.checkOut ? formatTime(day.checkOut) : 'open'}`
                            : day.leaveType ?? (day.status === 'HOLIDAY' ? 'Holiday' : 'No punch')}
                          {day.workedMinutes > 0 ? ` · ${formatMinutes(day.workedMinutes)}` : ''}
                        </Text>
                      </View>
                      <StatusPill status={day.status} />
                      <Button compact mode="text" onPress={() => setSelected(day)} style={{ minWidth: 0 }}>
                        View
                      </Button>
                    </Row>
                  </View>
                ))}
              </Card>
            </>
          ) : null}
        </View>
      ) : null}

      {tab === 'regularize' ? (
        <View style={{ marginTop: spacing.lg }}>
          <SegmentedControl
            value={regScope}
            options={[
              { value: 'mine', label: 'Mine' },
              { value: 'team', label: 'Team' },
            ]}
            onChange={setRegScope}
          />
          <PrimaryButton
            onPress={() => router.push('/attendance/regularize')}
            icon="plus"
            style={{ marginTop: spacing.md }}
          >
            New correction
          </PrimaryButton>

          {regularizations.loading && !regularizations.data ? <Loader label="Loading corrections…" /> : null}
          {regularizations.error ? (
            <ErrorState error={regularizations.error} onRetry={regularizations.reload} />
          ) : null}
          <View style={{ marginTop: spacing.lg, gap: spacing.md }}>
            {regularizations.data?.items.length === 0 ? (
              <EmptyState
                icon="calendar-check-outline"
                title="No corrections"
                message={
                  regScope === 'mine'
                    ? 'Missing punches can be fixed from the quick action on your home screen.'
                    : 'Nothing from your team is waiting here.'
                }
              />
            ) : null}
            {regularizations.data?.items.map((item) => {
              const mine = item.employee.id === employeeId;
              return (
                <Card key={item.id}>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <Text variant="titleSmall" style={{ color: colors.ink }}>
                      {formatDate(item.date)}
                    </Text>
                    <StatusPill status={item.status} />
                  </Row>
                  {!mine ? (
                    <Text variant="labelMedium" style={{ color: colors.ink3, marginTop: 2 }}>
                      {item.employee.name} · {item.employee.empCode}
                    </Text>
                  ) : null}
                  <Text variant="bodyMedium" style={{ color: colors.ink2, marginTop: spacing.sm }}>
                    {formatTime(item.checkIn)} – {formatTime(item.checkOut)}
                  </Text>
                  <Text variant="bodySmall" style={{ color: colors.ink2, marginTop: 4 }}>
                    {item.reason}
                  </Text>
                  {item.status === 'PENDING' && !mine ? (
                    <Row gap={spacing.sm} style={{ marginTop: spacing.md }}>
                      <Button
                        mode="contained"
                        compact
                        onPress={() => decide('regularizations', item.id, true)}
                        style={{ flex: 1, borderRadius: radius.md }}
                      >
                        Approve
                      </Button>
                      <Button
                        mode="outlined"
                        compact
                        onPress={() => decide('regularizations', item.id, false)}
                        style={{ flex: 1, borderRadius: radius.md }}
                      >
                        Reject
                      </Button>
                    </Row>
                  ) : null}
                </Card>
              );
            })}
          </View>
        </View>
      ) : null}

      {tab === 'remote' ? (
        <View style={{ marginTop: spacing.lg }}>
          {isAdmin ? (
            <SegmentedControl
              value={remoteScope}
              options={[
                { value: 'mine', label: 'Mine' },
                { value: 'all', label: 'Everyone' },
              ]}
              onChange={setRemoteScope}
            />
          ) : null}
          {remote.loading && !remote.data ? <Loader label="Loading remote work…" /> : null}
          {remote.error ? <ErrorState error={remote.error} onRetry={remote.reload} /> : null}
          <View style={{ marginTop: spacing.lg, gap: spacing.md }}>
            {remote.data?.items.length === 0 ? (
              <EmptyState
                icon="laptop"
                title="No remote work"
                message="Punching in outside an office geofence files a remote-work request for HR."
              />
            ) : null}
            {remote.data?.items.map((item) => {
              const mine = item.employee.id === employeeId;
              return (
                <Card key={item.id}>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <Text variant="titleSmall" style={{ color: colors.ink }}>
                      {formatDate(item.date)}
                    </Text>
                    <StatusPill status={item.status} />
                  </Row>
                  <Text variant="labelMedium" style={{ color: colors.ink3, marginTop: 2 }}>
                    {mine ? 'You' : `${item.employee.name} · ${item.employee.empCode}`}
                  </Text>
                  <Row gap={spacing.lg} style={{ marginTop: spacing.sm }}>
                    <Text variant="bodySmall" style={{ color: colors.ink2 }}>
                      {formatTime(item.checkIn)} – {formatTime(item.checkOut)}
                    </Text>
                    <Text variant="bodySmall" style={{ color: colors.ink2 }}>
                      {formatMinutes(item.workedMinutes)}
                    </Text>
                  </Row>
                  {item.latitude !== null && item.longitude !== null ? (
                    <Text variant="labelSmall" style={{ color: colors.ink3, marginTop: 4 }}>
                      {item.latitude.toFixed(4)}, {item.longitude.toFixed(4)}
                    </Text>
                  ) : null}
                  {item.status === 'PENDING' && isAdmin && !mine ? (
                    <Row gap={spacing.sm} style={{ marginTop: spacing.md }}>
                      <Button
                        mode="contained"
                        compact
                        onPress={() => decide('remote-requests', item.id, true)}
                        style={{ flex: 1, borderRadius: radius.md }}
                      >
                        Approve
                      </Button>
                      <Button
                        mode="outlined"
                        compact
                        onPress={() => decide('remote-requests', item.id, false)}
                        style={{ flex: 1, borderRadius: radius.md }}
                      >
                        Reject
                      </Button>
                    </Row>
                  ) : null}
                </Card>
              );
            })}
          </View>
        </View>
      ) : null}

      {tab === 'report' ? (
        <View style={{ marginTop: spacing.lg }}>
          <MonthSwitcher month={month} onChange={setMonth} />
          <Row gap={spacing.md} style={{ marginTop: spacing.md }}>
            <PrimaryButton onPress={shareCsv} loading={sharing} icon="share-variant-outline" style={{ flex: 1 }}>
              Share CSV
            </PrimaryButton>
          </Row>
          {report.loading && !report.data ? <Loader label="Building report…" /> : null}
          {report.error ? <ErrorState error={report.error} onRetry={report.reload} /> : null}
          <View style={{ marginTop: spacing.lg, gap: spacing.md }}>
            {report.data?.items.map((row) => (
              <Card key={row.empCode}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <View style={{ flex: 1 }}>
                    <Text variant="titleSmall" style={{ color: colors.ink }}>
                      {row.name}
                    </Text>
                    <Text variant="labelSmall" style={{ color: colors.ink3 }}>
                      {row.empCode}
                    </Text>
                  </View>
                  <Text variant="titleSmall" style={{ color: colors.ink }}>
                    {formatMinutes(row.workedMinutes)}
                  </Text>
                </Row>
                <Row gap={spacing.lg} style={{ marginTop: spacing.sm }}>
                  <Text variant="bodySmall" style={{ color: colors.ink2 }}>
                    P {row.present}
                  </Text>
                  <Text variant="bodySmall" style={{ color: colors.ink2 }}>
                    A {row.absent}
                  </Text>
                  <Text variant="bodySmall" style={{ color: colors.ink2 }}>
                    L {row.leave}
                  </Text>
                  <Text variant="bodySmall" style={{ color: colors.ink2 }}>
                    H {row.holidays}
                  </Text>
                </Row>
              </Card>
            ))}
            {report.data?.items.length === 0 ? (
              <EmptyState icon="chart-box-outline" title="No one to report" />
            ) : null}
          </View>
        </View>
      ) : null}

      <Portal>
        <Dialog visible={Boolean(selected)} onDismiss={() => setSelected(null)} style={{ borderRadius: radius.lg }}>
          <Dialog.Title>{selected ? formatDateLong(selected.date) : ''}</Dialog.Title>
          <Dialog.Content>
            {selected ? (
              <View style={{ gap: 2 }}>
                <InfoRow label="Status" value={selected.status.replace(/_/g, ' ').toLowerCase()} />
                <InfoRow label="Worked" value={formatMinutes(selected.workedMinutes)} />
                <InfoRow label="Mode" value={selected.workMode ?? '—'} />
                {selected.leaveType ? <InfoRow label="Leave" value={selected.leaveType} /> : null}
                {selected.regularized ? <InfoRow label="Regularized" value="Yes" /> : null}
                {selected.remoteStatus ? <InfoRow label="Remote approval" value={selected.remoteStatus} /> : null}
                <SectionTitle>Sessions</SectionTitle>
                {selected.sessions.length === 0 ? (
                  <Text variant="bodySmall" style={{ color: colors.ink3 }}>
                    No punch sessions for this day.
                  </Text>
                ) : (
                  selected.sessions.map((session) => (
                    <View key={session.id} style={[styles.session, { backgroundColor: colors.surface2 }]}>
                      <Row style={{ justifyContent: 'space-between' }}>
                        <Text variant="labelMedium" style={{ color: colors.ink }}>
                          {formatTime(session.checkIn)} – {session.checkOut ? formatTime(session.checkOut) : 'open'}
                        </Text>
                        <StatusPill status={session.workMode} />
                      </Row>
                      <Text variant="labelSmall" style={{ color: colors.ink3, marginTop: 2 }}>
                        {session.office?.name ?? 'No office match'}
                      </Text>
                    </View>
                  ))
                )}
              </View>
            ) : null}
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setSelected(null)}>Close</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      <Snackbar visible={Boolean(snack)} onDismiss={() => setSnack(null)} duration={3500}>
        {snack}
      </Snackbar>
    </Screen>
  );
}

const styles = StyleSheet.create({
  dayRow: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  dayBadge: { width: 44, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  session: { borderRadius: radius.md, padding: spacing.md, marginTop: spacing.sm },
});
