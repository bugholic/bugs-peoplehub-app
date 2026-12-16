import { useClerk } from '@clerk/expo';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Button, Snackbar, Text } from 'react-native-paper';

import { Avatar } from '@/components/avatar';
import { BugholicBadge } from '@/components/brand';
import { Card, Divider, Header, MenuRow, Row, Screen, SectionTitle, StatusPill } from '@/components/ui';
import { useMe } from '@/hooks/use-me';
import { API_URL } from '@/lib/api';
import { useAppColors, spacing } from '@/theme';

export default function MoreScreen() {
  const colors = useAppColors();
  const { employee, session, role, isAdmin } = useMe();
  const { signOut, setActive } = useClerk();
  const [snack, setSnack] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const name = employee ? `${employee.firstName} ${employee.lastName}`.trim() : (session?.name ?? 'You');

  async function switchOrganization() {
    setBusy(true);
    try {
      await setActive({ organization: null });
    } catch {
      setSnack('Could not switch organization');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen scroll bottomInset={120}>
      <Header title="More" subtitle="Workspace settings and your account" />

      <Card>
        <Row gap={spacing.md}>
          <Avatar name={name} photoUrl={employee?.photoUrl} size={56} />
          <View style={{ flex: 1 }}>
            <Text variant="titleMedium" style={{ color: colors.ink }}>
              {name}
            </Text>
            <Text variant="bodySmall" style={{ color: colors.ink3, marginTop: 1 }}>
              {[employee?.designation?.name, employee?.empCode].filter(Boolean).join(' · ') || session?.organizationId}
            </Text>
            <Row gap={spacing.sm} style={{ marginTop: spacing.sm }}>
              <StatusPill status={role === 'EMPLOYEE' ? 'ACTIVE' : 'APPROVED'} />
              <Text variant="labelSmall" style={{ color: colors.ink3 }}>
                {role.charAt(0) + role.slice(1).toLowerCase()}
              </Text>
            </Row>
          </View>
        </Row>
        {employee ? (
          <>
            <Divider />
            <Text variant="bodySmall" style={{ color: colors.ink2, marginTop: spacing.md }}>
              {employee.email}
            </Text>
            <Text variant="bodySmall" style={{ color: colors.ink2, marginTop: 2 }}>
              {[employee.department?.name, employee.designation?.name].filter(Boolean).join(' · ')}
            </Text>
          </>
        ) : null}
        {employee ? (
          <Button
            mode="outlined"
            onPress={() => router.push(`/employee/${employee.id}`)}
            style={{ marginTop: spacing.md, alignSelf: 'flex-start' }}
            icon="account-outline"
          >
            Open my profile
          </Button>
        ) : null}
      </Card>

      <SectionTitle>Workspace</SectionTitle>
      <Card padded={false}>
        <View style={{ paddingHorizontal: spacing.lg }}>
          <MenuRow
            icon="sitemap-outline"
            title="Org chart"
            subtitle="Reporting lines across the company"
            onPress={() => router.push('/org-chart')}
          />
          <Divider />
          <MenuRow
            icon="party-popper"
            title="Holidays"
            subtitle="Public and company holidays"
            onPress={() => router.push('/holidays')}
          />
          {isAdmin ? <Divider /> : null}
          {isAdmin ? (
            <MenuRow
              icon="office-building-marker-outline"
              title="Office locations"
              subtitle="Geofences used for office or remote punches"
              onPress={() => router.push('/office-locations')}
            />
          ) : null}
          {isAdmin ? <Divider /> : null}
          {isAdmin ? (
            <MenuRow
              icon="shape-outline"
              title="Structure"
              subtitle="Departments and designations"
              onPress={() => router.push('/structure')}
            />
          ) : null}
          {isAdmin ? <Divider /> : null}
          {isAdmin ? (
            <MenuRow
              icon="account-multiple-plus-outline"
              title="Organization"
              subtitle="Add existing accounts as members"
              onPress={() => router.push('/organization')}
            />
          ) : null}
          {isAdmin ? <Divider /> : null}
          {isAdmin ? (
            <MenuRow
              icon="image-outline"
              title="Company settings"
              subtitle="Banner, name, time zone and weekly off"
              onPress={() => router.push('/organization-settings')}
            />
          ) : null}
        </View>
      </Card>

      <SectionTitle>Account</SectionTitle>
      <Card padded={false}>
        <View style={{ paddingHorizontal: spacing.lg }}>
          <MenuRow
            icon="swap-horizontal"
            title="Switch organization"
            subtitle="Pick a different team"
            onPress={switchOrganization}
            right={busy ? undefined : undefined}
          />
          <Divider />
          <MenuRow
            icon="logout"
            title="Sign out"
            subtitle="End the session on this device"
            onPress={() => signOut()}
            right={<View />}
          />
        </View>
      </Card>

      <SectionTitle>About</SectionTitle>
      <Card>
        <BugholicBadge width={120} style={{ marginBottom: spacing.md, borderWidth: 1, borderColor: colors.line }} />
        <Text variant="bodySmall" style={{ color: colors.ink2, textAlign: 'center' }}>
          PeoplesHub · v1.0.0
        </Text>
        <Text variant="labelSmall" style={{ color: colors.ink3, marginTop: 4 }}>
          API: {API_URL}
        </Text>
        <Text variant="labelSmall" style={{ color: colors.ink3, marginTop: 2 }}>
          Time zone: Asia/Kolkata · role from Clerk organization
        </Text>
      </Card>

      <Snackbar visible={Boolean(snack)} onDismiss={() => setSnack(null)} duration={3500}>
        {snack}
      </Snackbar>
    </Screen>
  );
}
