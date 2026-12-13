import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { Button, Dialog, Portal, Snackbar, Text } from 'react-native-paper';

import { Avatar } from '@/components/avatar';
import { DateField } from '@/components/date-field';
import {
  Card,
  Divider,
  ErrorState,
  Field,
  InfoRow,
  Loader,
  PrimaryButton,
  Row,
  Screen,
  SectionTitle,
  SelectField,
  StackHeader,
  StatusPill,
} from '@/components/ui';
import { useApi } from '@/hooks/use-api';
import { useAsync } from '@/hooks/use-async';
import { useMe } from '@/hooks/use-me';
import { errorMessage } from '@/lib/api';
import { formatDate, todayIso } from '@/lib/dates';
import type { EmployeeDetail, Lookups } from '@/lib/types';
import { useAppColors, radius, spacing } from '@/theme';

type Form = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  joinDate: string;
  departmentId: string;
  designationId: string;
  locationId: string;
  reportingManagerId: string;
  status: 'ACTIVE' | 'INACTIVE';
};

function emptyForm(employee: EmployeeDetail): Form {
  return {
    firstName: employee.firstName,
    lastName: employee.lastName,
    email: employee.email,
    phone: employee.phone ?? '',
    joinDate: employee.joinDate,
    departmentId: employee.department?.id ?? '',
    designationId: employee.designation?.id ?? '',
    locationId: employee.location?.id ?? '',
    reportingManagerId: employee.reportingManager?.id ?? '',
    status: employee.status,
  };
}

export default function EmployeeDetailScreen() {
  const colors = useAppColors();
  const params = useLocalSearchParams<{ id: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const api = useApi();
  // refreshMe: /api/me feeds the home screen (your manager, direct-report count, photo), so re-read it after a write here.
  const { employeeId, isAdmin, refresh: refreshMe } = useMe();

  const employee = useAsync((signal) => api<EmployeeDetail>(`/api/employees/${id}`, { signal }), [api, id], {
    enabled: Boolean(id),
  });
  const lookups = useAsync((signal) => api<Lookups>('/api/lookups', { signal }), [api, id], {
    enabled: Boolean(id) && isAdmin,
  });

  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<Form | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [phone, setPhone] = useState('');
  const [snack, setSnack] = useState<string | null>(null);

  const isSelf = Boolean(id && id === employeeId);

  function update<K extends keyof Form>(key: K, value: Form[K]) {
    setForm((current) => (current ? { ...current, [key]: value } : current));
  }

  async function save() {
    if (!form) return;
    setSaving(true);
    try {
      const updated = await api<EmployeeDetail>(`/api/employees/${id}`, {
        method: 'PATCH',
        body: {
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
          email: form.email.trim(),
          phone: form.phone.trim() || null,
          joinDate: form.joinDate,
          departmentId: form.departmentId || null,
          designationId: form.designationId || null,
          locationId: form.locationId || null,
          reportingManagerId: form.reportingManagerId || null,
          status: form.status,
        },
      });
      setEditing(false);
      setSnack('Profile updated');
      employee.mutate(() => updated);
      refreshMe();
    } catch (err) {
      setSnack(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function savePhone() {
    setSaving(true);
    try {
      const updated = await api<EmployeeDetail>(`/api/employees/${id}`, {
        method: 'PATCH',
        body: { phone: phone.trim() || null },
      });
      setPhoneOpen(false);
      setSnack('Phone updated');
      employee.mutate(() => updated);
      if (isSelf) refreshMe();
    } catch (err) {
      setSnack(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function changePhoto() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setSnack('Photo library permission is needed to change the picture.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (result.canceled || !result.assets[0]) return;

    const asset = result.assets[0];
    const body = new FormData();
    body.append(
      'file',
      {
        uri: asset.uri,
        name: asset.fileName ?? `photo-${Date.now()}.jpg`,
        type: asset.mimeType ?? 'image/jpeg',
      } as unknown as Blob,
    );

    setUploading(true);
    try {
      const result = await api<{ photoUrl: string }>(`/api/employees/${id}/photo`, { method: 'PUT', form: body });
      setSnack('Photo updated');
      employee.mutate((current) => (current ? { ...current, photoUrl: result.photoUrl } : current));
      if (isSelf) refreshMe();
    } catch (err) {
      setSnack(errorMessage(err));
    } finally {
      setUploading(false);
    }
  }

  function confirmDeactivate() {
    Alert.alert('Deactivate employee?', 'They keep their history but lose access until reactivated.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Deactivate',
        style: 'destructive',
         onPress: async () => {
          try {
            const updated = await api<EmployeeDetail>(`/api/employees/${id}`, { method: 'DELETE' });
            setSnack('Employee deactivated');
            employee.mutate(() => updated);
          } catch (err) {
            setSnack(errorMessage(err));
          }
        },
      },
    ]);
  }

  if (employee.loading && !employee.data) {
    return (
      <Screen>
        <StackHeader title="Employee" />
        <Loader label="Loading profile…" />
      </Screen>
    );
  }

  if (employee.error || !employee.data) {
    return (
      <Screen>
        <StackHeader title="Employee" />
        <ErrorState error={employee.error} onRetry={employee.reload} />
      </Screen>
    );
  }

  const person = employee.data;
  const name = `${person.firstName} ${person.lastName}`.trim();

  return (
    <Screen scroll bottomInset={spacing.xxxl}>
      <StackHeader
        title="Employee"
        right={
          isAdmin && !editing ? (
            <Button compact mode="text" onPress={() => { setForm(emptyForm(person)); setEditing(true); }}>
              Edit
            </Button>
          ) : undefined
        }
      />

      <Card>
        <Row gap={spacing.lg}>
          <Avatar name={name} photoUrl={person.photoUrl} size={72} onPress={changePhoto} />
          <View style={{ flex: 1 }}>
            <Text variant="titleLarge" style={{ color: colors.ink }}>
              {name}
            </Text>
            <Text variant="bodySmall" style={{ color: colors.ink3, marginTop: 2 }}>
              {person.designation?.name ?? 'No designation'} · {person.empCode}
            </Text>
            <Row gap={spacing.sm} style={{ marginTop: spacing.sm }}>
              <StatusPill status={person.status} />
              {person.hasLogin ? (
                <Text variant="labelSmall" style={{ color: colors.ink3 }}>
                  Login linked
                </Text>
              ) : null}
            </Row>
          </View>
        </Row>
        {(isSelf || isAdmin) && !editing ? (
          <Row gap={spacing.sm} style={{ marginTop: spacing.md }}>
            <Button mode="outlined" compact onPress={changePhoto} loading={uploading} icon="camera-outline">
              Change photo
            </Button>
            {isSelf && !isAdmin ? (
              <Button mode="text" compact onPress={() => { setPhone(person.phone ?? ''); setPhoneOpen(true); }} icon="phone-outline">
                Edit phone
              </Button>
            ) : null}
          </Row>
        ) : null}
      </Card>

      {editing && form ? (
        <>
          <SectionTitle>Edit profile</SectionTitle>
          <Card>
            <View style={{ gap: spacing.md }}>
              <Row gap={spacing.md}>
                <View style={{ flex: 1 }}>
                  <Field label="First name" value={form.firstName} onChangeText={(value) => update('firstName', value)} />
                </View>
                <View style={{ flex: 1 }}>
                  <Field label="Last name" value={form.lastName} onChangeText={(value) => update('lastName', value)} />
                </View>
              </Row>
              <Field
                label="Email"
                value={form.email}
                onChangeText={(value) => update('email', value)}
                keyboardType="email-address"
              />
              <Field
                label="Phone"
                value={form.phone}
                onChangeText={(value) => update('phone', value)}
                keyboardType="phone-pad"
              />
              <DateField label="Join date" value={form.joinDate} onChange={(value) => update('joinDate', value)} maximumDate={todayIso()} />
              <SelectField
                label="Department"
                value={form.departmentId || null}
                options={(lookups.data?.departments ?? []).map((item) => ({ value: item.id, label: item.name }))}
                onChange={(value) => update('departmentId', value)}
              />
              <SelectField
                label="Designation"
                value={form.designationId || null}
                options={(lookups.data?.designations ?? []).map((item) => ({ value: item.id, label: item.name }))}
                onChange={(value) => update('designationId', value)}
              />
              <SelectField
                label="Location"
                value={form.locationId || null}
                options={(lookups.data?.locations ?? []).map((item) => ({ value: item.id, label: item.name }))}
                onChange={(value) => update('locationId', value)}
              />
              <SelectField
                label="Reporting manager"
                value={form.reportingManagerId || null}
                options={(lookups.data?.managers ?? [])
                  .filter((manager) => manager.id !== id)
                  .map((manager) => ({ value: manager.id, label: manager.name, hint: manager.empCode }))}
                onChange={(value) => update('reportingManagerId', value)}
              />
              <SelectField
                label="Status"
                value={form.status}
                options={[
                  { value: 'ACTIVE', label: 'Active' },
                  { value: 'INACTIVE', label: 'Inactive' },
                ]}
                onChange={(value) => update('status', value as Form['status'])}
              />
            </View>
          </Card>
          <Row gap={spacing.md} style={{ marginTop: spacing.lg }}>
            <PrimaryButton onPress={save} loading={saving} style={{ flex: 1 }} icon="content-save-outline">
              Save
            </PrimaryButton>
            <Button
              mode="outlined"
              onPress={() => {
                setEditing(false);
                setForm(emptyForm(person));
              }}
              style={{ borderRadius: radius.md }}
              contentStyle={{ height: 52 }}
            >
              Cancel
            </Button>
          </Row>
        </>
      ) : (
        <>
          <SectionTitle>Details</SectionTitle>
          <Card>
            <InfoRow label="Email" value={person.email} />
            <InfoRow label="Phone" value={person.phone ?? '—'} />
            <InfoRow label="Joined" value={formatDate(person.joinDate)} />
            <Divider />
            <InfoRow label="Department" value={person.department?.name ?? '—'} />
            <InfoRow label="Designation" value={person.designation?.name ?? '—'} />
            <InfoRow label="Location" value={person.location?.name ?? '—'} />
            <InfoRow
              label="Manager"
              value={
                person.reportingManager
                  ? `${person.reportingManager.firstName} ${person.reportingManager.lastName}`.trim()
                  : '—'
              }
            />
            <InfoRow label="App login" value={person.hasLogin ? 'Linked' : 'Not joined yet'} />
          </Card>

          {isAdmin ? (
            <Button
              mode="outlined"
              textColor={colors.ink2}
              onPress={confirmDeactivate}
              style={{ marginTop: spacing.lg, borderRadius: radius.md }}
              icon="account-off-outline"
            >
              Deactivate employee
            </Button>
          ) : null}
        </>
      )}

      <Portal>
        <Dialog visible={phoneOpen} onDismiss={() => setPhoneOpen(false)} style={{ borderRadius: radius.lg }}>
          <Dialog.Title>Update phone</Dialog.Title>
          <Dialog.Content>
            <Field
              label="Phone"
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              autoFocus
            />
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setPhoneOpen(false)}>Cancel</Button>
            <Button onPress={savePhone} loading={saving}>
              Save
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      <Snackbar visible={Boolean(snack)} onDismiss={() => setSnack(null)} duration={3500}>
        {snack}
      </Snackbar>
    </Screen>
  );
}
