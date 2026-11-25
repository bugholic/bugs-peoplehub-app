import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Button, Snackbar, Text } from 'react-native-paper';

import { DateField } from '@/components/date-field';
import {
  Card,
  ErrorState,
  Field,
  Loader,
  PrimaryButton,
  Row,
  Screen,
  SectionTitle,
  SelectField,
  SegmentedControl,
  StackHeader,
} from '@/components/ui';
import { useApi } from '@/hooks/use-api';
import { useAsync } from '@/hooks/use-async';
import { useMe } from '@/hooks/use-me';
import { errorMessage } from '@/lib/api';
import { formatDate, todayIso } from '@/lib/dates';
import type { LeaveBalances, LeaveRequest, LeaveType } from '@/lib/types';
import { useAppColors, radius, spacing } from '@/theme';

type DayPart = 'FULL' | 'FIRST_HALF' | 'SECOND_HALF';

export default function ApplyLeaveScreen() {
  const colors = useAppColors();
  const api = useApi();
  const { employeeId } = useMe();

  const types = useAsync((signal) => api<{ items: LeaveType[] }>('/api/leave/types', { signal }), [api, employeeId]);
  const balances = useAsync((signal) => api<LeaveBalances>('/api/leave/balances', { signal }), [api, employeeId]);

  const [leaveTypeId, setLeaveTypeId] = useState<string | null>(null);
  const [fromDate, setFromDate] = useState(todayIso());
  const [toDate, setToDate] = useState(todayIso());
  const [dayPart, setDayPart] = useState<DayPart>('FULL');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedType = types.data?.items.find((type) => type.id === leaveTypeId) ?? null;
  const balance = balances.data?.balances.find((item) => item.leaveTypeId === leaveTypeId) ?? null;

  async function submit() {
    if (!leaveTypeId) {
      setError('Pick a leave type.');
      return;
    }
    if (reason.trim().length < 3) {
      setError('Add a short reason (at least 3 characters).');
      return;
    }
    if (dayPart !== 'FULL' && fromDate !== toDate) {
      setError('Half days apply to a single date. Pick the same start and end date.');
      return;
    }
    if (toDate < fromDate) {
      setError('The end date can’t be before the start date.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await api<LeaveRequest>('/api/leave/requests', {
        method: 'POST',
        body: {
          leaveTypeId,
          fromDate,
          toDate,
          dayPart,
          reason: reason.trim(),
        },
      });
      router.back();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen scroll bottomInset={spacing.xxxl}>
      <StackHeader title="Apply for leave" />

      {types.loading && !types.data ? <Loader label="Loading leave types…" /> : null}
      {types.error ? <ErrorState error={types.error} onRetry={types.reload} /> : null}

      <SectionTitle>What</SectionTitle>
      <Card>
        <View style={{ gap: spacing.md }}>
          <SelectField
            label="Leave type"
            value={leaveTypeId}
            options={(types.data?.items ?? []).map((type) => ({
              value: type.id,
              label: `${type.name} (${type.code})`,
              hint: type.paid ? 'Paid' : 'Unpaid',
            }))}
            onChange={(value) => {
              setLeaveTypeId(value);
              const type = types.data?.items.find((item) => item.id === value);
              if (type && !type.allowHalfDay) setDayPart('FULL');
            }}
          />
          {balance ? (
            <Row gap={spacing.lg}>
              <View>
                <Text variant="labelSmall" style={{ color: colors.ink3 }}>
                  Available
                </Text>
                <Text variant="titleMedium" style={{ color: colors.ink }}>
                  {balance.available} days
                </Text>
              </View>
              <View>
                <Text variant="labelSmall" style={{ color: colors.ink3 }}>
                  Used
                </Text>
                <Text variant="titleMedium" style={{ color: colors.ink }}>
                  {balance.used}
                </Text>
              </View>
              <View>
                <Text variant="labelSmall" style={{ color: colors.ink3 }}>
                  Pending
                </Text>
                <Text variant="titleMedium" style={{ color: colors.ink }}>
                  {balance.pending}
                </Text>
              </View>
            </Row>
          ) : null}
        </View>
      </Card>

      <SectionTitle>When</SectionTitle>
      <Card>
        <View style={{ gap: spacing.md }}>
          <DateField label="From" value={fromDate} onChange={setFromDate} />
          <DateField
            label="To"
            value={toDate}
            onChange={setToDate}
            minimumDate={fromDate}
            disabled={dayPart !== 'FULL'}
          />
          {selectedType?.allowHalfDay ? (
            <SegmentedControl
              value={dayPart}
              options={[
                { value: 'FULL', label: 'Full day' },
                { value: 'FIRST_HALF', label: 'First half' },
                { value: 'SECOND_HALF', label: 'Second half' },
              ]}
              onChange={(value) => {
                setDayPart(value);
                if (value !== 'FULL') setToDate(fromDate);
              }}
            />
          ) : null}
          <Text variant="labelSmall" style={{ color: colors.ink3 }}>
            Approximate range: {formatDate(fromDate)} → {formatDate(toDate)} · weekends and holidays are skipped.
          </Text>
        </View>
      </Card>

      <SectionTitle>Why</SectionTitle>
      <Card>
        <Field
          label="Reason"
          value={reason}
          onChangeText={setReason}
          multiline
          numberOfLines={4}
          style={{ minHeight: 96 }}
        />
      </Card>

      <View style={{ marginTop: spacing.xl, gap: spacing.md }}>
        <PrimaryButton onPress={submit} loading={saving} icon="send-outline">
          Submit request
        </PrimaryButton>
        <Button mode="text" onPress={() => router.back()} style={{ borderRadius: radius.md }}>
          Cancel
        </Button>
      </View>

      <Snackbar visible={Boolean(error)} onDismiss={() => setError(null)} duration={5000}>
        {error ?? ''}
      </Snackbar>
    </Screen>
  );
}
