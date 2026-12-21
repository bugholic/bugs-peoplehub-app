import { useState } from 'react';
import { View } from 'react-native';
import { Button, Dialog, IconButton, Portal, Text } from 'react-native-paper';

import { DateField } from '@/components/date-field';
import {
  Card,
  Divider,
  EmptyState,
  ErrorState,
  Field,
  Loader,
  Row,
  Screen,
  SectionTitle,
  SelectField,
  StackHeader,
} from '@/components/ui';
import { useOnlineApi } from '@/hooks/use-online-api';
import { useLocalQuery } from '@/hooks/use-local-query';
import { useMe } from '@/hooks/use-me';
import { errorMessage } from '@/lib/api';
import { cycleLabel, formatDate, todayIso } from '@/lib/dates';
import type { Holiday, Lookups } from '@/lib/types';
import { useAppColors, radius, spacing } from '@/theme';
import { useToast } from '@/components/toast';

export default function HolidaysScreen() {
  const colors = useAppColors();
  const api = useOnlineApi();
  const { isAdmin, employeeId, yearCycle } = useMe();
  // Years follow the organization's year cycle (e.g. 2026 = Apr 2026 – Mar 2027); step from the current one.
  const [offset, setOffset] = useState(0);
  const year = (yearCycle?.year ?? new Date().getFullYear()) + offset;
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [date, setDate] = useState(todayIso());
  const [locationId, setLocationId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  const holidays = useLocalQuery<{ items: Holiday[] }>(`/api/holidays?year=${year}`, {
    enabled: Boolean(employeeId),
  });
  const lookups = useLocalQuery<Lookups>('/api/lookups', { enabled: isAdmin });

  async function add() {
    if (!name.trim()) {
      toast.info('Give the holiday a name.');
      return;
    }
    setSaving(true);
    try {
      await api('/api/holidays', {
        method: 'POST',
        body: { name: name.trim(), date, locationId: locationId || null },
      });
      setName('');
      setOpen(false);
      toast.success('Holiday added');
      holidays.reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function remove(holiday: Holiday) {
    try {
      await api(`/api/holidays/${holiday.id}`, { method: 'DELETE' });
      toast.success('Holiday removed');
      holidays.reload();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  return (
    <Screen scroll bottomInset={spacing.xxxl}>
      <StackHeader
        title="Holidays"
        right={isAdmin ? <IconButton icon="plus" onPress={() => setOpen(true)} /> : undefined}
      />

      <Row gap={spacing.sm} style={{ justifyContent: 'space-between' }}>
        <IconButton icon="chevron-left" onPress={() => setOffset((value) => value - 1)} />
        <Text variant="titleMedium" style={{ color: colors.ink }}>
          {cycleLabel(year, yearCycle?.startMonth)}
        </Text>
        <IconButton icon="chevron-right" onPress={() => setOffset((value) => value + 1)} />
      </Row>

      {holidays.loading && !holidays.data ? <Loader label="Loading holidays…" /> : null}
      {holidays.error ? <ErrorState error={holidays.error} onRetry={holidays.reload} /> : null}

      {holidays.data?.items.length === 0 ? (
        <EmptyState
          icon="calendar-blank-outline"
          title="No holidays this year"
          message={isAdmin ? 'Add public and company holidays so attendance marks them correctly.' : 'Nothing has been published yet.'}
        />
      ) : null}

      <SectionTitle>
        {holidays.data ? `${holidays.data.items.length} holidays` : 'Holidays'}
      </SectionTitle>

      <Card padded={false}>
        {holidays.data?.items.map((holiday, index) => (
          <View key={holiday.id}>
            {index > 0 ? <Divider inset={spacing.lg} /> : null}
            <Row gap={spacing.md} style={{ paddingHorizontal: spacing.lg, paddingVertical: spacing.md }}>
              <View style={{ flex: 1 }}>
                <Text variant="bodyLarge" style={{ color: colors.ink }}>
                  {holiday.name}
                </Text>
                <Text variant="labelSmall" style={{ color: colors.ink3, marginTop: 1 }}>
                  {formatDate(holiday.date)}
                  {holiday.location ? ` · ${holiday.location.name}` : ' · All locations'}
                </Text>
              </View>
              {isAdmin ? <IconButton icon="trash-can-outline" size={19} onPress={() => remove(holiday)} /> : null}
            </Row>
          </View>
        ))}
      </Card>

      <Portal>
        <Dialog visible={open} onDismiss={() => setOpen(false)} style={{ borderRadius: radius.lg }}>
          <Dialog.Title>New holiday</Dialog.Title>
          <Dialog.Content>
            <View style={{ gap: spacing.md, marginTop: spacing.sm }}>
              <Field label="Name" value={name} onChangeText={setName} autoFocus />
              <DateField label="Date" value={date} onChange={setDate} />
              <SelectField
                label="Location"
                value={locationId}
                options={[
                  { value: '', label: 'All locations' },
                  ...(lookups.data?.locations ?? []).map((item) => ({ value: item.id, label: item.name })),
                ]}
                onChange={(value) => setLocationId(value || null)}
              />
            </View>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setOpen(false)}>Cancel</Button>
            <Button onPress={add} loading={saving}>
              Add
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

    </Screen>
  );
}
