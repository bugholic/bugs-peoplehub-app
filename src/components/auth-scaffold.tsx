import { LinearGradient } from 'expo-linear-gradient';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BrandLogo, BugholicBadge } from '@/components/brand';
import { useAppColors, radius, spacing } from '@/theme';

export function AuthScaffold({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const colors = useAppColors();

  return (
    <View style={[styles.root, { backgroundColor: colors.night }]}>
      <LinearGradient
        colors={['#000000', '#000000', '#14123a']}
        locations={[0, 0.35, 1]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <SafeAreaView style={styles.safe} edges={['top', 'bottom', 'left', 'right']}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.hero}>
            <BrandLogo width={240} />
            <Text variant="bodyMedium" style={styles.tagline}>
              Directory, leave and attendance for your team.
            </Text>
          </View>

          <View style={[styles.card, { backgroundColor: colors.surface }]}>
            <Text variant="headlineSmall" style={{ color: colors.ink }}>
              {title}
            </Text>
            <Text variant="bodyMedium" style={{ color: colors.ink2, marginTop: 4 }}>
              {subtitle}
            </Text>
            <View style={{ marginTop: spacing.xl, gap: spacing.md }}>{children}</View>
          </View>

          {footer ? <View style={styles.footer}>{footer}</View> : null}

          <BugholicBadge width={72} style={styles.badge} />
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  safe: { flex: 1 },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xxxl,
    paddingBottom: spacing.xxl,
    justifyContent: 'center',
  },
  hero: { alignItems: 'center', marginBottom: spacing.xxl },
  tagline: { color: '#c9c6f5', marginTop: spacing.xs, textAlign: 'center' },
  card: {
    borderRadius: radius.xl,
    padding: spacing.xl,
  },
  footer: { marginTop: spacing.xl, alignItems: 'center', gap: spacing.sm },
  badge: { marginTop: spacing.xxl, opacity: 0.92 },
});
