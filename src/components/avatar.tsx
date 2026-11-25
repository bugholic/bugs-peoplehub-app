import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Avatar as PaperAvatar, TouchableRipple, useTheme } from 'react-native-paper';

import { useAuthToken } from '@/hooks/use-api';
import { absoluteUrl } from '@/lib/api';

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export function Avatar({
  name,
  photoUrl,
  size = 44,
  onPress,
}: {
  name: string;
  photoUrl?: string | null;
  size?: number;
  onPress?: () => void;
}) {
  const theme = useTheme();
  const token = useAuthToken();
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const uri = absoluteUrl(photoUrl);
  const failed = Boolean(uri) && failedUri === uri;

  const content =
    uri && !failed ? (
      <Image
        source={{ uri, headers: token ? { Authorization: `Bearer ${token}` } : undefined }}
        style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: theme.colors.surfaceVariant }}
        contentFit="cover"
        transition={140}
        cachePolicy="memory-disk"
        onError={() => setFailedUri(uri)}
      />
    ) : (
      <PaperAvatar.Text
        size={size}
        label={initials(name) || '?'}
        style={{ backgroundColor: theme.colors.primaryContainer }}
        labelStyle={{
          color: theme.colors.onPrimaryContainer,
          fontFamily: 'HankenGrotesk_600SemiBold',
          fontSize: size * 0.36,
        }}
      />
    );

  if (!onPress) return <View style={styles.wrap}>{content}</View>;

  return (
    <TouchableRipple onPress={onPress} borderless style={{ borderRadius: size / 2 }}>
      {content}
    </TouchableRipple>
  );
}

const styles = StyleSheet.create({
  wrap: { alignSelf: 'flex-start' },
});
