import { useState } from 'react';
import { View } from 'react-native';
import { Button, Dialog, IconButton, Portal, Snackbar, Text } from 'react-native-paper';

import {
  Card,
  Divider,
  EmptyState,
  ErrorState,
  Field,
  InfoRow,
  Loader,
  PrimaryButton,
  Row,
  Screen,
  SectionTitle,
  StackHeader,
  StatusPill,
} from '@/components/ui';
import { useApi } from '@/hooks/use-api';
import { useAsync } from '@/hooks/use-async';
import { useMe } from '@/hooks/use-me';
import { errorMessage } from '@/lib/api';
import type { Location } from '@/lib/types';
import { useAppColors, radius, spacing } from '@/theme';

type Draft = { name: string; latitude: string; longitude: string; radiusMeters: string };

const EMPTY: Draft = { name: '', latitude: '', longitude: '', radiusMeters: '200' };

function toDraft(location?: Location): Draft {
  if (!location) return EMPTY;
  return {
    name: location.name,
    latitude: location.latitude === null ? '' : String(location.latitude),
    longitude: location.longitude === null ? '' : String(location.longitude),
    radiusMeters: String(location.radiusMeters),
  };
}

export default function OfficeLocationsScreen() {
  const colors = useAppColors();
  const api = useApi();
  const { isAdmin } = useMe();
  const locations = useAsync((signal) => api<{ items: Location[] }>('/api/locations', { signal }), [api], {
    enabled: isAdmin,
  });

  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [snack, setSnack] = useState<string | null>(null);

  function openCreate() {
    setEditingId(null);
    setDraft(EMPTY);
    setOpen(true);
  }

  function openEdit(location: Location) {
    setEditingId(location.id);
    setDraft(toDraft(location));
    setOpen(true);
  }

  function update(key: keyof Draft, value: string) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  async function save() {
    if (!draft.name.trim()) {
      setSnack('A location needs a name.');
      return;
    }
    const hasLat = draft.latitude.trim().length > 0;
    const hasLng = draft.longitude.trim().length > 0;
    if (hasLat !== hasLng) {
      setSnack('Set latitude and longitude together, or leave both empty.');
      return;
    }

    const body: Record<string, unknown> = {
      name: draft.name.trim(),
      radiusMeters: Number(draft.radiusMeters) || 200,
    };
    if (hasLat && hasLng) {
      body.latitude = Number(draft.latitude);
      body.longitude = Number(draft.longitude);
    } else if (editingId) {
      body.latitude = null;
      body.longitude = null;
    }

    setSaving(true);
    try {
      if (editingId) {
        await api(`/api/locations/${editingId}`, { method: 'PATCH', body });
      } else {
        await api('/api/locations', { method: 'POST', body });
      }
      setOpen(false);
      setSnack(editingId ? 'Location updated' : 'Location added');
      locations.reload();
    } catch (err) {
      setSnack(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  if (!isAdmin) {
    return (
      <Screen>
        <StackHeader title="Office locations" />
        <EmptyState icon="lock-outline" title="Admins only" message="Only admins can manage geofences." />
      </Screen>
    );
  }

  return (
    <Screen scroll bottomInset={spacing.xxxl}>
      <StackHeader title="Office locations" right={<IconButton icon="plus" onPress={openCreate} />} />

      <Text variant="bodySmall" style={{ color: colors.ink2 }}>
        Locations with coordinates become geofenced offices. Punches inside the radius are marked office; anywhere else
        is remote and needs approval.
      </Text>

      {locations.loading && !locations.data ? <Loader label="Loading locations…" /> : null}
      {locations.error ? <ErrorState error={locations.error} onRetry={locations.reload} /> : null}

      <SectionTitle>{locations.data ? `${locations.data.items.length} locations` : 'Locations'}</SectionTitle>

      {locations.data?.items.length === 0 ? (
        <EmptyState
          icon="office-building-marker-outline"
          title="No locations yet"
          message="Add an office with coordinates so the app can detect office punches."
          action={<PrimaryButton onPress={openCreate} icon="plus">Add location</PrimaryButton>}
        />
      ) : null}

      <View style={{ gap: spacing.md }}>
        {locations.data?.items.map((location) => (
          <Card key={location.id}>
            <Row gap={spacing.md} align="flex-start">
              <View style={{ flex: 1 }}>
                <Text variant="titleMedium" style={{ color: colors.ink }}>
                  {location.name}
                </Text>
                <Row gap={spacing.sm} style={{ marginTop: spacing.xs }}>
                  <StatusPill status={location.isOffice ? 'OFFICE' : 'REMOTE'} />
                  <Text variant="labelSmall" style={{ color: colors.ink3 }}>
                    {location.isOffice ? `${location.radiusMeters} m radius` : 'No geofence'}
                  </Text>
                </Row>
              </View>
              <IconButton icon="pencil-outline" size={19} onPress={() => openEdit(location)} />
            </Row>
            {location.isOffice ? (
              <>
                <Divider />
                <View style={{ marginTop: spacing.sm }}>
                  <InfoRow label="Latitude" value={String(location.latitude)} />
                  <InfoRow label="Longitude" value={String(location.longitude)} />
                </View>
              </>
            ) : null}
          </Card>
        ))}
      </View>

      <Portal>
        <Dialog visible={open} onDismiss={() => setOpen(false)} style={{ borderRadius: radius.lg }}>
          <Dialog.Title>{editingId ? 'Edit location' : 'New location'}</Dialog.Title>
          <Dialog.Content>
            <View style={{ gap: spacing.md, marginTop: spacing.sm }}>
              <Field label="Name" value={draft.name} onChangeText={(value) => update('name', value)} autoFocus />
              <Row gap={spacing.md}>
                <View style={{ flex: 1 }}>
                  <Field
                    label="Latitude"
                    value={draft.latitude}
                    onChangeText={(value) => update('latitude', value)}
                    keyboardType="numbers-and-punctuation"
                    placeholder="12.9716"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Field
                    label="Longitude"
                    value={draft.longitude}
                    onChangeText={(value) => update('longitude', value)}
                    keyboardType="numbers-and-punctuation"
                    placeholder="77.5946"
                  />
                </View>
              </Row>
              <Field
                label="Radius (metres)"
                value={draft.radiusMeters}
                onChangeText={(value) => update('radiusMeters', value)}
                keyboardType="number-pad"
              />
              <Text variant="labelSmall" style={{ color: colors.ink3 }}>
                Leave both coordinates empty for a location without a geofence.
              </Text>
            </View>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setOpen(false)}>Cancel</Button>
            <Button onPress={save} loading={saving}>
              Save
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      <Snackbar visible={Boolean(snack)} onDismiss={() => setSnack(null)} duration={4000}>
        {snack}
      </Snackbar>
    </Screen>
  );
}
