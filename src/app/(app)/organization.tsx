import { useOrganization } from '@clerk/expo';
import { useState } from 'react';
import { View } from 'react-native';
import { Snackbar, Text } from 'react-native-paper';

import {
  Card,
  EmptyState,
  Field,
  InfoRow,
  PrimaryButton,
  Screen,
  SectionTitle,
  SelectField,
  StackHeader,
} from '@/components/ui';
import { useApi } from '@/hooks/use-api';
import { useMe } from '@/hooks/use-me';
import { errorMessage } from '@/lib/api';
import { useAppColors, spacing } from '@/theme';

const ROLES = [
  { value: 'EMPLOYEE', label: 'Employee', hint: 'Directory, leave and attendance' },
  { value: 'MANAGER', label: 'Manager', hint: 'Also approves their team' },
  { value: 'ADMIN', label: 'Admin', hint: 'Full HR access' },
];

export default function OrganizationScreen() {
  const colors = useAppColors();
  const api = useApi();
  const { isAdmin } = useMe();
  const { organization } = useOrganization();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('EMPLOYEE');
  const [saving, setSaving] = useState(false);
  const [snack, setSnack] = useState<string | null>(null);

  async function add() {
    if (!email.trim()) {
      setSnack('Enter the email of an existing account.');
      return;
    }
    setSaving(true);
    try {
      await api('/api/organization/members', { method: 'POST', body: { email: email.trim(), role } });
      setEmail('');
      setSnack('Member added. They will get an employee record on their next visit.');
    } catch (err) {
      setSnack(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  if (!isAdmin) {
    return (
      <Screen>
        <StackHeader title="Organization" />
        <EmptyState icon="lock-outline" title="Admins only" message="Only admins can add members." />
      </Screen>
    );
  }

  return (
    <Screen scroll bottomInset={spacing.xxxl}>
      <StackHeader title="Organization" />

      <Card>
        <Text variant="titleMedium" style={{ color: colors.ink }}>
          {organization?.name ?? 'Your organization'}
        </Text>
        <Text variant="bodySmall" style={{ color: colors.ink3, marginTop: 2 }}>
          Members sign up first, then an admin adds their account here.
        </Text>
        {organization ? (
          <View style={{ marginTop: spacing.md }}>
            <InfoRow label="Members" value={String(organization.membersCount ?? '—')} />
            <InfoRow label="Pending invites" value={String(organization.pendingInvitationsCount ?? 0)} />
          </View>
        ) : null}
      </Card>

      <SectionTitle>Add an existing account</SectionTitle>
      <Card>
        <View style={{ gap: spacing.md }}>
          <Field
            label="Email"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            placeholder="teammate@company.com"
          />
          <SelectField label="Role" value={role} options={ROLES} onChange={setRole} />
          <PrimaryButton onPress={add} loading={saving} icon="account-plus-outline">
            Add member
          </PrimaryButton>
        </View>
      </Card>

      <Text variant="labelSmall" style={{ color: colors.ink3, marginTop: spacing.lg }}>
        The role maps to Clerk organization roles: admin, manager (custom) and member. No email is sent — ask them to
        sign up with this exact email first.
      </Text>

      <Snackbar visible={Boolean(snack)} onDismiss={() => setSnack(null)} duration={5000}>
        {snack}
      </Snackbar>
    </Screen>
  );
}
