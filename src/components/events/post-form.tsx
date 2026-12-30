import { useState } from 'react';
import { View } from 'react-native';
import { Button } from 'react-native-paper';

import { useToast } from '@/components/toast';
import { Card, Field, Notice, Row, SelectField } from '@/components/ui';
import { useOnlineApi } from '@/hooks/use-online-api';
import { errorMessage } from '@/lib/api';
import type { EventAnnouncement, EventTagItem } from '@/lib/types';
import { spacing } from '@/theme';

/** Writes a new post, or edits `editing` in place. */
export function PostForm({
  tags,
  editing,
  invalidates,
  onClose,
}: {
  tags: EventTagItem[];
  editing?: EventAnnouncement;
  invalidates: string[];
  onClose: () => void;
}) {
  const api = useOnlineApi();
  const toast = useToast();
  const [title, setTitle] = useState(editing?.title ?? '');
  const [body, setBody] = useState(editing?.body ?? '');
  const [tagId, setTagId] = useState(editing?.tagId ?? '');
  const [saving, setSaving] = useState(false);
  const defaultTag = tags.find((tag) => tag.systemKey === 'GENERAL') ?? tags[0];
  // Falls back when nothing is chosen yet or the chosen tag was deleted.
  const selectedTagId = tags.some((tag) => tag.id === tagId) ? tagId : (defaultTag?.id ?? '');

  async function save() {
    setSaving(true);
    try {
      const payload = { title: title.trim(), body: body.trim() || null, tagId: selectedTagId };
      if (editing) await api(`/api/events/${editing.id}`, { method: 'PATCH', body: payload, invalidates });
      else await api('/api/events', { method: 'POST', body: payload, invalidates });
    } catch (err) {
      toast.error(errorMessage(err));
      setSaving(false);
      return;
    }
    toast.success(editing ? 'Post updated' : 'Posted');
    onClose();
  }

  return (
    <Card>
      <View style={{ gap: spacing.md }}>
        <Field
          label="Title"
          placeholder="e.g. Diwali celebration on Friday"
          value={title}
          onChangeText={setTitle}
          maxLength={150}
          autoCapitalize="sentences"
          autoFocus
        />
        <Field
          label="Details (optional)"
          placeholder="Time, place and anything else people should know"
          value={body}
          onChangeText={setBody}
          maxLength={2000}
          autoCapitalize="sentences"
          multiline
          numberOfLines={4}
          style={{ minHeight: 104 }}
        />
        <SelectField
          label="Tag"
          value={selectedTagId || null}
          options={tags.map((tag) => ({ value: tag.id, label: tag.name }))}
          onChange={setTagId}
          placeholder="Choose a tag"
          disabled={tags.length === 0}
        />
        {tags.length === 0 ? <Notice kind="warning">Every post needs a tag. Add one under Manage tags first.</Notice> : null}
        <Row style={{ justifyContent: 'flex-end' }}>
          <Button mode="text" disabled={saving} onPress={onClose}>
            Cancel
          </Button>
          <Button mode="contained" loading={saving} disabled={saving || !title.trim() || !selectedTagId} onPress={() => void save()}>
            {editing ? 'Save changes' : 'Post'}
          </Button>
        </Row>
      </View>
    </Card>
  );
}
