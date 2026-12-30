import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon, IconButton, Menu, Text } from 'react-native-paper';

import { Avatar } from '@/components/avatar';
import { Card, Row } from '@/components/ui';
import { postDayLabel, type Celebration } from '@/lib/event-feed';
import type { EventAnnouncement, EventPerson, EventTagItem } from '@/lib/types';
import { radius, spacing, useAppColors } from '@/theme';

function PostHeader({ person, meta, menu }: { person: EventPerson; meta: string; menu?: ReactNode }) {
  const colors = useAppColors();
  return (
    <Row align="flex-start" gap={spacing.md}>
      <Avatar name={person.name} photoUrl={person.photoUrl} size={40} />
      <View style={styles.fill}>
        <Text variant="titleSmall" style={{ color: colors.ink }} numberOfLines={1}>
          {person.name}
        </Text>
        {person.designation ? (
          <Text variant="bodySmall" style={{ color: colors.ink3 }} numberOfLines={1}>
            {person.designation}
          </Text>
        ) : null}
        <Text variant="bodySmall" style={{ color: colors.ink3 }}>
          {meta}
        </Text>
      </View>
      {menu}
    </Row>
  );
}

export function AnnouncementPost({
  announcement,
  day,
  today,
  canManage,
  busy,
  onEdit,
  onDelete,
}: {
  announcement: EventAnnouncement;
  day: string;
  today: string;
  canManage: boolean;
  busy: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const colors = useAppColors();
  const [menuOpen, setMenuOpen] = useState(false);
  const edited = announcement.updatedAt !== announcement.createdAt;
  const pick = (action: () => void) => () => {
    setMenuOpen(false);
    action();
  };

  return (
    <Card>
      <PostHeader
        person={announcement.author}
        meta={`${postDayLabel(day, today)} · ${announcement.tag.name}${edited ? ' · Edited' : ''}`}
        menu={
          canManage ? (
            <Menu
              visible={menuOpen}
              onDismiss={() => setMenuOpen(false)}
              anchorPosition="bottom"
              contentStyle={{ borderRadius: radius.md }}
              anchor={
                <IconButton
                  icon="dots-horizontal"
                  size={20}
                  style={styles.menuButton}
                  accessibilityLabel={`Options for ${announcement.title}`}
                  disabled={busy}
                  onPress={() => setMenuOpen(true)}
                />
              }
            >
              <Menu.Item leadingIcon="pencil-outline" title="Edit" onPress={pick(onEdit)} />
              <Menu.Item leadingIcon="trash-can-outline" title="Delete" titleStyle={{ color: colors.bad }} onPress={pick(onDelete)} />
            </Menu>
          ) : null
        }
      />
      <Text variant="titleMedium" style={{ color: colors.ink, marginTop: spacing.md }}>
        {announcement.title}
      </Text>
      {announcement.body ? (
        <Text variant="bodyMedium" style={{ color: colors.ink2, marginTop: spacing.xs }}>
          {announcement.body}
        </Text>
      ) : null}
    </Card>
  );
}

export function CelebrationPost({ celebration, today, tags }: { celebration: Celebration; today: string; tags: EventTagItem[] }) {
  const colors = useAppColors();
  const birthday = celebration.kind === 'birthday';
  const tag = tags.find((t) => t.systemKey === (birthday ? 'BIRTHDAY' : 'ANNIVERSARY'));
  const label = tag?.name ?? (birthday ? 'Birthday' : 'Work anniversary');
  const firstName = celebration.name.split(' ')[0];
  const tone = birthday ? { bg: colors.badSoft, fg: colors.bad } : { bg: colors.warnSoft, fg: colors.warn };
  const message =
    celebration.kind === 'birthday'
      ? `Happy birthday, ${firstName}!`
      : `Congratulations on ${celebration.years} ${celebration.years === 1 ? 'year' : 'years'} with us, ${firstName}!`;

  return (
    <Card padded={false} style={styles.clip}>
      <View style={{ padding: spacing.lg }}>
        <PostHeader person={celebration} meta={`${postDayLabel(celebration.date, today)} · ${label}`} />
      </View>
      <View style={[styles.band, { backgroundColor: tone.bg }]}>
        <Icon source={birthday ? 'cake-variant-outline' : 'party-popper'} size={36} color={tone.fg} />
        <Text variant="titleMedium" style={{ color: tone.fg, textAlign: 'center' }}>
          {message}
        </Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, minWidth: 0 },
  menuButton: { margin: -spacing.sm },
  clip: { overflow: 'hidden' },
  band: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xxl,
  },
});
