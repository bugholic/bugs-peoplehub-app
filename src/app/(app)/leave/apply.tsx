import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Button, Text } from 'react-native-paper';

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
import { useLocalQuery } from '@/hooks/use-local-query';
import { useMe } from '@/hooks/use-me';
import { useSync } from '@/hooks/use-sync';
import { errorMessage } from '@/lib/api';
import { estimateLeaveDays } from '@/lib/sync/mutations';
import { formatDate, todayIso } from '@/lib/dates';
import type { LeaveBalances, LeaveType } from '@/lib/types';
import { useAppColors, radius, spacing } from '@/theme';
import { useToast } from '@/components/toast';

type DayPart = 'FULL' | 'FIRST_HALF' | 'SECOND_HALF';

export default function ApplyLeaveScreen() {
  const colors = useAppColors();
  const { employeeId, employee } = useMe();
  const sync = useSync();

  const types = useLocalQuery<{ items: LeaveType[] }>('/api/leave/types', { enabled: Boolean(employeeId) });
  const balances = useLocalQuery<LeaveBalances>('/api/leave/balances', { enabled: Boolean(employeeId) });

  const [leaveTypeId, setLeaveTypeId] = useState<string | null>(null);
  const [fromDate, setFromDate] = useState(todayIso());
  const [toDate, setToDate] = useState(todayIso());
  const [dayPart, setDayPart] = useState<DayPart>('FULL');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  const selectedType = types.data?.items.find((type) => type.id === leaveTypeId) ?? null;
  const balance = balances.data?.balances.find((item) => item.leaveTypeId === leaveTypeId) ?? null;

  async function submit() {
    if (!leaveTypeId) {
      toast.error('Pick a leave type.');
      return;
    }
    if (reason.trim().length < 3) {
      toast.error('Add a short reason (at least 3 characters).');
      return;
    }
    if (dayPart !== 'FULL' && fromDate !== toDate) {
      toast.error('Half days apply to a single date. Pick the same start and end date.');
      return;
    }
    if (toDate < fromDate) {
      toast.error('The end date can’t be before the start date.');
      return;
    }

    if (!selectedType || !employeeId || !employee) {
      toast.error('Your profile is still loading. Try again in a moment.');
      return;
    }

    setSaving(true);
    try {
      // Saved to the phone's outbox first; sent right away when online (server validation errors come back
      // here), otherwise synced in the background.
      const outcome = await sync.submit('leave.apply', {
        leaveTypeId,
        fromDate,
        toDate,
        dayPart,
        reason: reason.trim(),
        leaveType: { id: selectedType.id, name: selectedType.name, code: selectedType.code },
        employee: {
          id: employeeId,
          name: `${employee.firstName} ${employee.lastName}`.trim(),
          empCode: employee.empCode,
        },
        days: estimateLeaveDays(fromDate, toDate, dayPart),
      });
      if (outcome.status === 'failed') {
        // Keep the form so they can fix it; the rejected row isn't kept around.
        await sync.discard(outcome.mutation.id);
        toast.error(outcome.error);
        return;
      }
      if (outcome.status === 'queued') toast.info('Leave request saved on this phone. It will sync when you are back online.');
      else toast.success('Leave request submitted');
      router.back();
    } catch (err) {
      toast.error(errorMessage(err));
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

    </Screen>
  );
}
