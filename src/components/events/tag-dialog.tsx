import { useState } from 'react';
import { Alert as RNAlert, ScrollView, View } from 'react-native';
import { Button, Dialog, IconButton, Portal, Text } from 'react-native-paper';

import { useToast } from '@/components/toast';
import { Divider, Field, Row } from '@/components/ui';
import { useOnlineApi } from '@/hooks/use-online-api';
import { errorMessage } from '@/lib/api';
import type { EventTagItem } from '@/lib/types';
import { radius, spacing, useAppColors } from '@/theme';

export function TagDialog({
  visible,
  onClose,
  tags,
  invalidates,
}: {
  visible: boolean;
  onClose: () => void;
  tags: EventTagItem[];
  invalidates: string[];
}) {
  return (
    <Portal>
      <Dialog visible={visible} onDismiss={onClose} style={{ borderRadius: radius.lg, maxHeight: '85%' }}>
        <Dialog.Title>Manage tags</Dialog.Title>
        <Dialog.ScrollArea style={{ borderColor: 'transparent' }}>
          <ScrollView keyboardShouldPersistTaps="handled">
            <TagList tags={tags} invalidates={invalidates} />
          </ScrollView>
        </Dialog.ScrollArea>
        <Dialog.Actions>
          <Button onPress={onClose}>Done</Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

function TagList({ tags, invalidates }: { tags: EventTagItem[]; invalidates: string[] }) {
  const colors = useAppColors();
  const api = useOnlineApi();
  const toast = useToast();
  const [newName, setNewName] = useState('');
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function send(path: string, method: 'POST' | 'PATCH' | 'DELETE', done: string, name?: string): Promise<boolean> {
    setBusy(true);
    try {
      await api(path, { method, ...(name === undefined ? {} : { body: { name } }), invalidates });
      toast.success(done);
      return true;
    } catch (err) {
      toast.error(errorMessage(err));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function add() {
    if (await send('/api/events/tags', 'POST', 'Tag added', newName.trim())) setNewName('');
  }

  async function rename(tag: EventTagItem) {
    const name = renaming?.name.trim() ?? '';
    if (name === tag.name || (await send(`/api/events/tags/${tag.id}`, 'PATCH', 'Tag renamed', name))) setRenaming(null);
  }

  function confirmDelete(tag: EventTagItem) {
    RNAlert.alert('Delete tag?', `“${tag.name}” will be removed.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => void send(`/api/events/tags/${tag.id}`, 'DELETE', 'Tag deleted') },
    ]);
  }

  return (
    <View>
      <Text variant="bodySmall" style={{ color: colors.ink3, marginBottom: spacing.sm }}>
        Every post carries one tag. A tag can be deleted once no posts use it.
      </Text>
      {tags.map((tag, index) => (
        <View key={tag.id}>
          {index > 0 ? <Divider /> : null}
          {renaming?.id === tag.id ? (
            <View style={{ paddingVertical: spacing.sm, gap: spacing.sm }}>
              <Field
                label="Tag name"
                value={renaming.name}
                onChangeText={(name) => setRenaming({ id: tag.id, name })}
                maxLength={40}
                autoCapitalize="sentences"
                autoFocus
              />
              <Row style={{ justifyContent: 'flex-end' }}>
                <Button mode="text" compact disabled={busy} onPress={() => setRenaming(null)}>
                  Cancel
                </Button>
                <Button mode="contained" compact disabled={busy || !renaming.name.trim()} onPress={() => void rename(tag)}>
                  Save
                </Button>
              </Row>
            </View>
          ) : (
            <Row gap={0}>
              <Text variant="bodyMedium" style={{ color: colors.ink, flex: 1 }} numberOfLines={1}>
                {tag.name}
              </Text>
              <Text variant="bodySmall" style={{ color: colors.ink3 }}>
                {tag.announcementCount} {tag.announcementCount === 1 ? 'post' : 'posts'}
              </Text>
              <IconButton
                icon="pencil-outline"
                size={18}
                accessibilityLabel={`Rename ${tag.name}`}
                disabled={busy}
                onPress={() => setRenaming({ id: tag.id, name: tag.name })}
              />
              <IconButton
                icon="trash-can-outline"
                size={18}
                accessibilityLabel={`Delete ${tag.name}`}
                disabled={busy || tag.announcementCount > 0}
                onPress={() => confirmDelete(tag)}
              />
            </Row>
          )}
        </View>
      ))}
      <View style={{ marginTop: spacing.md, gap: spacing.sm }}>
        <Field
          label="New tag"
          placeholder="e.g. Festival"
          value={newName}
          onChangeText={setNewName}
          maxLength={40}
          autoCapitalize="sentences"
        />
        <Button mode="contained" icon="tag-plus-outline" disabled={busy || !newName.trim()} onPress={() => void add()}>
          Add tag
        </Button>
      </View>
    </View>
  );
}
