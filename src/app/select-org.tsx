import { useClerk, useOrganizationList } from '@clerk/expo';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { ActivityIndicator, Icon, Surface, Text, TouchableRipple } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SecondaryButton } from '@/components/ui';
import { clerkMessage } from '@/lib/clerk-errors';
import { useAppColors, radius, spacing } from '@/theme';

export default function SelectOrgScreen() {
  const colors = useAppColors();
  const { setActive, signOut } = useClerk();
  const { userMemberships, isLoaded } = useOrganizationList({ userMemberships: true });
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const memberships = userMemberships?.data ?? [];

  async function choose(organizationId: string) {
    setBusyId(organizationId);
    setError(null);
    try {
      await setActive({ organization: organizationId });
    } catch (err) {
      setError(clerkMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <View style={[styles.root, { backgroundColor: colors.canvas }]}>
      <SafeAreaView style={styles.fill} edges={['top', 'bottom', 'left', 'right']}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <Text variant="labelMedium" style={{ color: colors.ink3, letterSpacing: 1.2, textTransform: 'uppercase' }}>
            Step 2 of 2
          </Text>
          <Text variant="headlineMedium" style={{ color: colors.ink, marginTop: 4 }}>
            Pick your organization
          </Text>
          <Text variant="bodyMedium" style={{ color: colors.ink2, marginTop: 4 }}>
            PeoplesHub scopes your team, attendance and leave to one organization at a time.
          </Text>

          <View style={{ marginTop: spacing.xl, gap: spacing.md }}>
            {!isLoaded ? <ActivityIndicator style={{ marginTop: spacing.xxl }} /> : null}
            {isLoaded && memberships.length === 0 ? (
              <Surface elevation={0} style={[styles.empty, { backgroundColor: colors.surface, borderColor: colors.line }]}>
                <Icon source="office-building-outline" size={28} color={colors.ink3} />
                <Text variant="titleSmall" style={{ color: colors.ink, marginTop: spacing.sm }}>
                  No organizations yet
                </Text>
                <Text variant="bodySmall" style={{ color: colors.ink2, textAlign: 'center', marginTop: 4 }}>
                  Ask your HR admin to add this email to the organization, then come back and pull to refresh by
                  signing in again.
                </Text>
              </Surface>
            ) : null}

            {memberships.map((membership) => {
              const organization = membership.organization;
              const isBusy = busyId === organization.id;
              return (
                <Surface
                  key={membership.id}
                  elevation={0}
                  style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.line }]}
                >
                  <TouchableRipple
                    borderless
                    onPress={() => choose(organization.id)}
                    disabled={Boolean(busyId)}
                    style={{ borderRadius: radius.lg }}
                  >
                    <View style={styles.row}>
                      <View style={[styles.mark, { backgroundColor: colors.brandSoft }]}>
                        <Text variant="titleMedium" style={{ color: colors.brandInk }}>
                          {organization.name.slice(0, 2).toUpperCase()}
                        </Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text variant="titleSmall" style={{ color: colors.ink }}>
                          {organization.name}
                        </Text>
                        <Text variant="bodySmall" style={{ color: colors.ink3, marginTop: 1 }}>
                          {membership.role.replace('org:', '').replace('_', ' ')}
                        </Text>
                      </View>
                      {isBusy ? <ActivityIndicator size={18} /> : <Icon source="chevron-right" size={22} color={colors.ink3} />}
                    </View>
                  </TouchableRipple>
                </Surface>
              );
            })}

            {userMemberships?.hasNextPage ? (
              <SecondaryButton onPress={() => userMemberships.fetchNext?.()} icon="dots-horizontal">
                Load more
              </SecondaryButton>
            ) : null}

            {error ? (
              <Text variant="bodySmall" style={{ color: colors.ink2 }}>
                {error}
              </Text>
            ) : null}
          </View>

          <View style={styles.footer}>
            <SecondaryButton onPress={() => signOut()} icon="logout">
              Sign out
            </SecondaryButton>
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  fill: { flex: 1 },
  content: { padding: spacing.lg, paddingTop: spacing.xxxl },
  card: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg },
  mark: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  empty: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.xl,
    alignItems: 'center',
  },
  footer: { marginTop: spacing.xxl, alignItems: 'center' },
});
