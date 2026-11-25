import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Button, Snackbar } from 'react-native-paper';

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
  StackHeader,
} from '@/components/ui';
import { useApi } from '@/hooks/use-api';
import { useAsync } from '@/hooks/use-async';
import { errorMessage } from '@/lib/api';
import { todayIso } from '@/lib/dates';
import type { EmployeeSummary, Lookups } from '@/lib/types';
import { radius, spacing } from '@/theme';

export default function NewEmployeeScreen() {
  const api = useApi();
  const lookups = useAsync((signal) => api<Lookups>('/api/lookups', { signal }), [api]);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [joinDate, setJoinDate] = useState(todayIso());
  const [departmentId, setDepartmentId] = useState<string | null>(null);
  const [designationId, setDesignationId] = useState<string | null>(null);
  const [locationId, setLocationId] = useState<string | null>(null);
  const [managerId, setManagerId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (!firstName.trim() || !lastName.trim() || !email.trim()) {
      setError('First name, last name and email are required.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await api<EmployeeSummary>('/api/employees', {
        method: 'POST',
        body: {
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          email: email.trim(),
          phone: phone.trim() || null,
          joinDate,
          departmentId: departmentId || null,
          designationId: designationId || null,
          locationId: locationId || null,
          reportingManagerId: managerId || null,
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
      <StackHeader title="New employee" />

      {lookups.loading && !lookups.data ? <Loader label="Loading structure…" /> : null}
      {lookups.error ? <ErrorState error={lookups.error} onRetry={lookups.reload} /> : null}

      <SectionTitle>Identity</SectionTitle>
      <Card>
        <View style={{ gap: spacing.md }}>
          <Row gap={spacing.md}>
            <View style={{ flex: 1 }}>
              <Field label="First name" value={firstName} onChangeText={setFirstName} autoCapitalize="words" />
            </View>
            <View style={{ flex: 1 }}>
              <Field label="Last name" value={lastName} onChangeText={setLastName} autoCapitalize="words" />
            </View>
          </Row>
          <Field
            label="Work email"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
          />
          <Field label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
          <DateField label="Join date" value={joinDate} onChange={setJoinDate} maximumDate={todayIso()} />
        </View>
      </Card>

      <SectionTitle>Placement</SectionTitle>
      <Card>
        <View style={{ gap: spacing.md }}>
          <SelectField
            label="Department"
            value={departmentId}
            options={(lookups.data?.departments ?? []).map((item) => ({ value: item.id, label: item.name }))}
            onChange={setDepartmentId}
          />
          <SelectField
            label="Designation"
            value={designationId}
            options={(lookups.data?.designations ?? []).map((item) => ({ value: item.id, label: item.name }))}
            onChange={setDesignationId}
          />
          <SelectField
            label="Location"
            value={locationId}
            options={(lookups.data?.locations ?? []).map((item) => ({ value: item.id, label: item.name }))}
            onChange={setLocationId}
          />
          <SelectField
            label="Reporting manager"
            value={managerId}
            options={(lookups.data?.managers ?? []).map((item) => ({
              value: item.id,
              label: item.name,
              hint: item.empCode,
            }))}
            onChange={setManagerId}
          />
        </View>
      </Card>

      <View style={{ marginTop: spacing.xl, gap: spacing.md }}>
        <PrimaryButton onPress={submit} loading={saving} icon="account-plus-outline">
          Create employee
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
