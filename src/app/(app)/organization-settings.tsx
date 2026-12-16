import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Snackbar, Switch, Text } from 'react-native-paper';

import { BannerImage } from '@/components/hero';
import {
  Card,
  EmptyState,
  ErrorState,
  Field,
  Loader,
  PrimaryButton,
  Row,
  Screen,
  SectionTitle,
  StackHeader,
} from '@/components/ui';
import { useApi } from '@/hooks/use-api';
import { useAsync } from '@/hooks/use-async';
import { useMe } from '@/hooks/use-me';
import { errorMessage } from '@/lib/api';
import { useAppColors, radius, spacing } from '@/theme';

type OrgSettings = {
  name: string;
  timeZone: string;
  weekOff: string;
  calendarEnabled: boolean;
  bannerUrl: string | null;
};

export default function OrganizationSettingsScreen() {
  const colors = useAppColors();
  const api = useApi();
  const { isAdmin, refresh: refreshMe } = useMe();
  const settings = useAsync((signal) => api<OrgSettings>('/api/organization', { signal }), [api], { enabled: isAdmin });

  // Edits are layered over the fetched settings, so the form has no setState-in-effect sync.
  const [draft, setDraft] = useState<Partial<OrgSettings>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [snack, setSnack] = useState<string | null>(null);

  const data = settings.data;
  const name = draft.name ?? data?.name ?? '';
  const timeZone = draft.timeZone ?? data?.timeZone ?? '';
  const weekOff = draft.weekOff ?? data?.weekOff ?? '';
  const calendarEnabled = draft.calendarEnabled ?? data?.calendarEnabled ?? false;
  const bannerUrl = draft.bannerUrl !== undefined ? draft.bannerUrl : (data?.bannerUrl ?? null);

  async function pickBanner() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setSnack('Photo library permission is needed to change the banner.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [5, 1],
      quality: 0.85,
    });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];

    const body = new FormData();
    body.append(
      'file',
      {
        uri: asset.uri,
        name: asset.fileName ?? `banner-${Date.now()}.jpg`,
        type: asset.mimeType ?? 'image/jpeg',
      } as unknown as Blob,
    );

    setBusy('banner');
    try {
      const res = await api<{ bannerUrl: string }>('/api/organization/banner', { method: 'PUT', form: body });
      setDraft((current) => ({ ...current, bannerUrl: res.bannerUrl }));
      refreshMe();
      setSnack('Banner updated');
    } catch (err) {
      setSnack(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  async function removeBanner() {
    setBusy('banner');
    try {
      await api('/api/organization/banner', { method: 'DELETE' });
      setDraft((current) => ({ ...current, bannerUrl: null }));
      refreshMe();
      setSnack('Banner removed');
    } catch (err) {
      setSnack(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  async function saveName() {
    if (name.trim().length < 2) {
      setSnack('Enter at least 2 characters.');
      return;
    }
    setBusy('name');
    try {
      const res = await api<{ name: string }>('/api/organization/profile', {
        method: 'PATCH',
        body: { name: name.trim() },
      });
      setDraft((current) => ({ ...current, name: res.name }));
      setSnack('Company name updated');
    } catch (err) {
      setSnack(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  async function patch(body: Partial<OrgSettings>, key: string, message: string) {
    setBusy(key);
    try {
      const res = await api<OrgSettings>('/api/organization', { method: 'PATCH', body });
      setDraft((current) => ({ ...current, ...res }));
      setSnack(message);
    } catch (err) {
      setSnack(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  function setCalendarEnabled(value: boolean) {
    setDraft((current) => ({ ...current, calendarEnabled: value }));
    patch({ calendarEnabled: value }, 'calendar', value ? 'Calendar enabled' : 'Calendar disabled');
  }

  if (!isAdmin) {
    return (
      <Screen>
        <StackHeader title="Company settings" />
        <EmptyState icon="lock-outline" title="Admins only" message="Only admins can change company branding and settings." />
      </Screen>
    );
  }

  return (
    <Screen scroll bottomInset={spacing.xxxl}>
      <StackHeader title="Company settings" />

      {settings.loading && !settings.data ? <Loader label="Loading settings…" /> : null}
      {settings.error ? <ErrorState error={settings.error} onRetry={settings.reload} /> : null}

      {settings.data ? (
        <>
          <Text variant="bodySmall" style={{ color: colors.ink2 }}>
            The company banner fills the top of everyone&apos;s home screen in the mobile app and the headers on the web.
          </Text>

          <SectionTitle>Company banner</SectionTitle>
          <Card padded={false}>
            <View style={[styles.banner, { backgroundColor: colors.night, borderColor: colors.line }]}>
              <BannerImage url={bannerUrl} />
            </View>
            <Row gap={spacing.sm} style={{ padding: spacing.lg }}>
              <PrimaryButton onPress={pickBanner} loading={busy === 'banner'} icon="image-edit-outline" style={{ flex: 1 }}>
                {bannerUrl ? 'Change banner' : 'Upload banner'}
              </PrimaryButton>
              {bannerUrl ? (
                <Button
                  mode="outlined"
                  onPress={removeBanner}
                  disabled={busy === 'banner'}
                  style={{ borderRadius: radius.md }}
                  contentStyle={{ height: 52 }}
                >
                  Remove
                </Button>
              ) : null}
            </Row>
          </Card>

          <SectionTitle>Company name</SectionTitle>
          <Card>
            <Field label="Name" value={name} onChangeText={(value) => setDraft((current) => ({ ...current, name: value }))} />
            <PrimaryButton onPress={saveName} loading={busy === 'name'} style={{ marginTop: spacing.md }} icon="content-save-outline">
              Save name
            </PrimaryButton>
          </Card>

          <SectionTitle>Time zone</SectionTitle>
          <Card>
            <Field
              label="IANA time zone"
              value={timeZone}
              onChangeText={(value) => setDraft((current) => ({ ...current, timeZone: value }))}
              autoCapitalize="none"
              placeholder="Asia/Kolkata"
            />
            <Text variant="labelSmall" style={{ color: colors.ink3, marginTop: spacing.sm }}>
              Drives when a day starts for check-ins, shifts and leave.
            </Text>
            <PrimaryButton
              onPress={() => patch({ timeZone }, 'tz', 'Time zone saved')}
              loading={busy === 'tz'}
              style={{ marginTop: spacing.md }}
              icon="clock-outline"
            >
              Save time zone
            </PrimaryButton>
          </Card>

          <SectionTitle>Weekly off</SectionTitle>
          <Card>
            <Field
              label="Weekly off pattern"
              value={weekOff}
              onChangeText={(value) => setDraft((current) => ({ ...current, weekOff: value }))}
              autoCapitalize="none"
              placeholder="0,6"
            />
            <Text variant="labelSmall" style={{ color: colors.ink3, marginTop: spacing.sm }}>
              Days nobody works, e.g. &quot;0,6&quot; for Sunday and Saturday (0 = Sunday). Time worked on these days counts as overtime.
            </Text>
            <PrimaryButton
              onPress={() => patch({ weekOff }, 'weekoff', 'Weekly off saved')}
              loading={busy === 'weekoff'}
              style={{ marginTop: spacing.md }}
              icon="calendar-week-outline"
            >
              Save weekly off
            </PrimaryButton>
          </Card>

          <SectionTitle>Google Calendar</SectionTitle>
          <Card>
            <Row style={{ justifyContent: 'space-between', gap: spacing.md }}>
              <View style={{ flex: 1 }}>
                <Text variant="bodyLarge" style={{ color: colors.ink }}>
                  Let employees show their calendar
                </Text>
                <Text variant="bodySmall" style={{ color: colors.ink2, marginTop: 2 }}>
                  Adds an optional &quot;Upcoming events&quot; card to the home screen.
                </Text>
              </View>
              <Switch value={calendarEnabled} onValueChange={setCalendarEnabled} disabled={busy === 'calendar'} />
            </Row>
          </Card>
        </>
      ) : null}

      <Snackbar visible={Boolean(snack)} onDismiss={() => setSnack(null)} duration={4000}>
        {snack}
      </Snackbar>
    </Screen>
  );
}

const styles = StyleSheet.create({
  banner: { height: 132, overflow: 'hidden', borderBottomWidth: StyleSheet.hairlineWidth },
});
