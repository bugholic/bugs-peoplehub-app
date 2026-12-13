import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, ProgressBar, Snackbar, Text } from 'react-native-paper';

import {
  Card,
  Divider,
  EmptyState,
  ErrorState,
  Header,
  Loader,
  PrimaryButton,
  Row,
  Screen,
  SegmentedControl,
  StatusPill,
} from '@/components/ui';
import { useApi } from '@/hooks/use-api';
import { useAsync } from '@/hooks/use-async';
import { useMe } from '@/hooks/use-me';
import { errorMessage } from '@/lib/api';
import { formatDate, todayIso, yearNow } from '@/lib/dates';
import type { LeaveBalances, LeaveRequest } from '@/lib/types';
import { useAppColors, radius, spacing } from '@/theme';

type Tab = 'balances' | 'requests' | 'approvals';

export default function LeaveScreen() {
  const colors = useAppColors();
  const { employeeId, isAdmin, isManager } = useMe();
  const api = useApi();

  const [tab, setTab] = useState<Tab>('balances');
  const [snack, setSnack] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const balances = useAsync(
    (signal) => api<LeaveBalances>(`/api/leave/balances?year=${yearNow()}`, { signal }),
    [api, employeeId],
    { enabled: Boolean(employeeId) },
  );

  const mine = useAsync(
    (signal) => api<{ items: LeaveRequest[] }>('/api/leave/requests?scope=mine', { signal }),
    [api, employeeId],
    { enabled: Boolean(employeeId) && tab === 'requests' },
  );

  const approvals = useAsync(
    (signal) =>
      api<{ items: LeaveRequest[] }>(
        `/api/leave/requests?scope=${isAdmin ? 'all' : 'team'}&status=PENDING`,
        { signal },
      ),
    [api, employeeId, isAdmin],
    { enabled: Boolean(employeeId) && tab === 'approvals' && isManager },
  );

  const tabs: { value: Tab; label: string; icon: string }[] = [
    { value: 'balances', label: 'Balances', icon: 'scale-balance' },
    { value: 'requests', label: 'My requests', icon: 'text-box-outline' },
    ...(isManager ? [{ value: 'approvals' as Tab, label: 'Approvals', icon: 'check-decagram-outline' }] : []),
  ];

  async function cancel(request: LeaveRequest) {
    const snapshot = mine.data;
    setBusyId(request.id);
    mine.mutate((current) =>
      current
        ? { ...current, items: current.items.map((item) => (item.id === request.id ? { ...item, status: 'CANCELLED' } : item)) }
        : current,
    );
    try {
      const updated = await api<LeaveRequest>(`/api/leave/requests/${request.id}/cancel`, { method: 'POST' });
      mine.mutate((current) =>
        current ? { ...current, items: current.items.map((item) => (item.id === request.id ? updated : item)) } : current,
      );
      balances.reload();
      setSnack('Leave request cancelled');
    } catch (err) {
      mine.mutate(() => snapshot);
      setSnack(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  async function decide(request: LeaveRequest, approve: boolean) {
    const snapshot = approvals.data;
    setBusyId(request.id);
    approvals.mutate((current) =>
      current ? { ...current, items: current.items.filter((item) => item.id !== request.id) } : current,
    );
    try {
      await api<LeaveRequest>(`/api/leave/requests/${request.id}/${approve ? 'approve' : 'reject'}`, {
        method: 'POST',
        body: {},
      });
      setSnack(approve ? 'Leave approved' : 'Leave rejected');
    } catch (err) {
      approvals.mutate(() => snapshot);
      setSnack(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  const today = todayIso();

  return (
    <Screen scroll bottomInset={120}>
      <Header
        title="Leave"
        subtitle="Balances, requests and approvals"
        right={
          <Button mode="contained-tonal" compact onPress={() => router.push('/leave/apply')} icon="plus">
            Apply
          </Button>
        }
      />

      <SegmentedControl value={tab} options={tabs} onChange={setTab} scrollable />

      {tab === 'balances' ? (
        <View style={{ marginTop: spacing.lg, gap: spacing.md }}>
          {balances.loading && !balances.data ? <Loader label="Loading balances…" /> : null}
          {balances.error ? <ErrorState error={balances.error} onRetry={balances.reload} /> : null}
          {balances.data?.balances.map((balance) => {
            const ratio = balance.granted > 0 ? Math.min(1, balance.used / balance.granted) : 0;
            return (
              <Card key={balance.leaveTypeId}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <View style={{ flex: 1 }}>
                    <Text variant="titleSmall" style={{ color: colors.ink }}>
                      {balance.name}
                    </Text>
                    <Text variant="labelSmall" style={{ color: colors.ink3, marginTop: 1 }}>
                      {balance.code} · {balance.paid ? 'Paid' : 'Unpaid'}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text variant="headlineSmall" style={{ color: colors.ink }}>
                      {balance.available}
                    </Text>
                    <Text variant="labelSmall" style={{ color: colors.ink3 }}>
                      days available
                    </Text>
                  </View>
                </Row>
                <ProgressBar
                  progress={ratio}
                  color={colors.brand}
                  style={{ height: 6, borderRadius: 3, marginTop: spacing.md, backgroundColor: colors.surface2 }}
                />
                <Row gap={spacing.lg} style={{ marginTop: spacing.md }}>
                  <Text variant="labelSmall" style={{ color: colors.ink2 }}>
                    Granted {balance.granted}
                  </Text>
                  <Text variant="labelSmall" style={{ color: colors.ink2 }}>
                    Used {balance.used}
                  </Text>
                  <Text variant="labelSmall" style={{ color: colors.ink2 }}>
                    Pending {balance.pending}
                  </Text>
                </Row>
              </Card>
            );
          })}
          {balances.data?.balances.length === 0 ? (
            <EmptyState icon="scale-balance" title="No leave types yet" message="An admin can add leave types." />
          ) : null}
        </View>
      ) : null}

      {tab === 'requests' ? (
        <View style={{ marginTop: spacing.lg, gap: spacing.md }}>
          {mine.loading && !mine.data ? <Loader label="Loading requests…" /> : null}
          {mine.error ? <ErrorState error={mine.error} onRetry={mine.reload} /> : null}
          {mine.data?.items.length === 0 ? (
            <EmptyState
              icon="beach"
              title="No leave requests"
              message="Apply for leave and it will show up here with its approval status."
              action={
                <PrimaryButton onPress={() => router.push('/leave/apply')} icon="plus">
                  Apply for leave
                </PrimaryButton>
              }
            />
          ) : null}
          {mine.data?.items.map((request) => {
            const cancellable =
              request.status === 'PENDING' || (request.status === 'APPROVED' && request.fromDate > today);
            return (
              <Card key={request.id}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Row gap={spacing.sm}>
                    <View style={[styles.typeChip, { backgroundColor: colors.brandSoft }]}>
                      <Text variant="labelSmall" style={{ color: colors.brandInk }}>
                        {request.leaveType.code}
                      </Text>
                    </View>
                    <Text variant="titleSmall" style={{ color: colors.ink }}>
                      {request.leaveType.name}
                    </Text>
                  </Row>
                  <StatusPill status={request.status} />
                </Row>
                <Text variant="bodyMedium" style={{ color: colors.ink2, marginTop: spacing.sm }}>
                  {formatDate(request.fromDate)}
                  {request.toDate !== request.fromDate ? ` → ${formatDate(request.toDate)}` : ''} · {request.days} day
                  {request.days === 1 ? '' : 's'}
                  {request.dayPart !== 'FULL' ? ` (${request.dayPart.replace('_', ' ').toLowerCase()})` : ''}
                </Text>
                <Text variant="bodySmall" style={{ color: colors.ink2, marginTop: 4 }}>
                  {request.reason}
                </Text>
                {request.approver ? (
                  <Text variant="labelSmall" style={{ color: colors.ink3, marginTop: spacing.sm }}>
                    Approver: {request.approver.name}
                    {request.decisionNote ? ` · ${request.decisionNote}` : ''}
                  </Text>
                ) : null}
                {cancellable ? (
                  <Button
                    mode="outlined"
                    compact
                    onPress={() => cancel(request)}
                    loading={busyId === request.id}
                    style={{ marginTop: spacing.md, alignSelf: 'flex-start', borderRadius: radius.md }}
                  >
                    Cancel request
                  </Button>
                ) : null}
              </Card>
            );
          })}
        </View>
      ) : null}

      {tab === 'approvals' ? (
        <View style={{ marginTop: spacing.lg, gap: spacing.md }}>
          {approvals.loading && !approvals.data ? <Loader label="Loading approvals…" /> : null}
          {approvals.error ? <ErrorState error={approvals.error} onRetry={approvals.reload} /> : null}
          {approvals.data?.items.length === 0 ? (
            <EmptyState icon="check-decagram-outline" title="All caught up" message="No leave requests are waiting for you." />
          ) : null}
          {approvals.data?.items.map((request) => (
            <Card key={request.id}>
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <Text variant="titleSmall" style={{ color: colors.ink }}>
                    {request.employee.name}
                  </Text>
                  <Text variant="labelSmall" style={{ color: colors.ink3 }}>
                    {request.employee.empCode} · {request.leaveType.name}
                  </Text>
                </View>
                <StatusPill status={request.status} />
              </Row>
              <Divider />
              <Text variant="bodyMedium" style={{ color: colors.ink2, marginTop: spacing.sm }}>
                {formatDate(request.fromDate)}
                {request.toDate !== request.fromDate ? ` → ${formatDate(request.toDate)}` : ''} · {request.days} day
                {request.days === 1 ? '' : 's'}
              </Text>
              <Text variant="bodySmall" style={{ color: colors.ink2, marginTop: 4 }}>
                {request.reason}
              </Text>
              <Row gap={spacing.sm} style={{ marginTop: spacing.md }}>
                <Button
                  mode="contained"
                  compact
                  onPress={() => decide(request, true)}
                  loading={busyId === request.id}
                  style={{ flex: 1, borderRadius: radius.md }}
                >
                  Approve
                </Button>
                <Button
                  mode="outlined"
                  compact
                  onPress={() => decide(request, false)}
                  style={{ flex: 1, borderRadius: radius.md }}
                >
                  Reject
                </Button>
              </Row>
            </Card>
          ))}
        </View>
      ) : null}

      <Snackbar visible={Boolean(snack)} onDismiss={() => setSnack(null)} duration={3500}>
        {snack}
      </Snackbar>
    </Screen>
  );
}

const styles = StyleSheet.create({
  typeChip: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill },
});
