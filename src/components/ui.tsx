import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import {
  ActivityIndicator,
  Appbar,
  Button,
  Icon,
  Menu,
  Surface,
  Text,
  TextInput,
  TouchableRipple,
  useTheme,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';

import { errorMessage } from '@/lib/api';
import { useAppColors, radius, spacing } from '@/theme';

export function Screen({
  children,
  scroll = false,
  refreshing = false,
  onRefresh,
  padded = true,
  bottomInset = spacing.xxl,
  style,
}: {
  children: ReactNode;
  scroll?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  padded?: boolean;
  bottomInset?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const colors = useAppColors();
  const theme = useTheme();
  const padding = padded ? { paddingHorizontal: spacing.lg } : undefined;

  return (
    <View style={[styles.fill, { backgroundColor: colors.canvas }]}>
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.fill}>
        <KeyboardAvoidingView
          style={styles.fill}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}
        >
          {scroll ? (
            <ScrollView
              style={styles.fill}
              contentContainerStyle={[padding, { paddingTop: spacing.sm, paddingBottom: bottomInset }, style]}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              refreshControl={
                onRefresh ? (
                  <RefreshControl
                    refreshing={refreshing}
                    onRefresh={onRefresh}
                    tintColor={theme.colors.primary}
                    colors={[theme.colors.primary]}
                  />
                ) : undefined
              }
            >
              {children}
            </ScrollView>
          ) : (
            <View style={[styles.fill, padding, style]}>{children}</View>
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

export function Header({
  title,
  subtitle,
  right,
  eyebrow,
}: {
  title: string;
  subtitle?: string;
  right?: ReactNode;
  eyebrow?: string;
}) {
  const colors = useAppColors();
  return (
    <View style={styles.header}>
      <View style={styles.flex}>
        {eyebrow ? (
          <Text variant="labelMedium" style={{ color: colors.ink3, letterSpacing: 1.2, textTransform: 'uppercase' }}>
            {eyebrow}
          </Text>
        ) : null}
        <Text variant="headlineMedium" style={{ color: colors.ink, marginTop: eyebrow ? 2 : 0 }}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="bodyMedium" style={{ color: colors.ink2, marginTop: 4 }}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right ? <View style={styles.headerRight}>{right}</View> : null}
    </View>
  );
}

export function StackHeader({ title, right }: { title: string; right?: ReactNode }) {
  const colors = useAppColors();
  return (
    <Appbar.Header statusBarHeight={0} elevated={false} style={{ backgroundColor: colors.canvas }}>
      <Appbar.BackAction onPress={() => router.back()} color={colors.ink} />
      <Appbar.Content
        title={title}
        titleStyle={{ fontFamily: 'BricolageGrotesque_600SemiBold', fontSize: 19, color: colors.ink }}
      />
      {right}
    </Appbar.Header>
  );
}

export function Card({
  children,
  onPress,
  style,
  padded = true,
}: {
  children: ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
}) {
  const colors = useAppColors();
  const content = <View style={padded ? { padding: spacing.lg } : undefined}>{children}</View>;

  return (
    <Surface
      elevation={0}
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.line },
        style,
      ]}
    >
      {onPress ? (
        <TouchableRipple onPress={onPress} borderless style={{ borderRadius: radius.lg }}>
          {content}
        </TouchableRipple>
      ) : (
        content
      )}
    </Surface>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  const colors = useAppColors();
  return (
    <View style={styles.sectionTitle}>
      <Text variant="titleMedium" style={{ color: colors.ink }}>
        {children}
      </Text>
      {action}
    </View>
  );
}

export function Row({
  children,
  gap = spacing.sm,
  style,
  align = 'center',
}: {
  children: ReactNode;
  gap?: number;
  style?: StyleProp<ViewStyle>;
  align?: ViewStyle['alignItems'];
}) {
  return <View style={[styles.row, { gap, alignItems: align }, style]}>{children}</View>;
}

export function StatTile({
  label,
  value,
  icon,
  tone,
}: {
  label: string;
  value: string;
  icon: string;
  tone?: 'brand' | 'green' | 'amber' | 'rose';
}) {
  const colors = useAppColors();
  const theme = useTheme();
  const map = {
    brand: { bg: colors.brandSoft, fg: colors.brandInk },
    green: { bg: theme.dark ? '#0f3a34' : '#d7f5ef', fg: theme.dark ? '#9ce8d9' : '#0b4f48' },
    amber: { bg: theme.dark ? '#3a2f14' : '#fdf1d6', fg: theme.dark ? '#f7d489' : '#5a4300' },
    rose: { bg: theme.dark ? '#40202a' : '#ffe4ea', fg: theme.dark ? '#ffb3c4' : '#8a1538' },
  } as const;
  const selected = map[tone ?? 'brand'];

  return (
    <Surface elevation={0} style={[styles.stat, { backgroundColor: colors.surface, borderColor: colors.line }]}>
      <View style={[styles.iconBadge, { backgroundColor: selected.bg }]}>
        <Icon source={icon} size={18} color={selected.fg} />
      </View>
      <Text variant="titleLarge" style={{ color: colors.ink, marginTop: 10 }}>
        {value}
      </Text>
      <Text variant="labelMedium" style={{ color: colors.ink3 }}>
        {label}
      </Text>
    </Surface>
  );
}

export function StatusPill({ status }: { status: string }) {
  const colors = useAppColors();
  const theme = useTheme();
  const tones: Record<string, { bg: string; fg: string; label: string }> = {
    PRESENT: { bg: theme.dark ? '#0f3a34' : '#d7f5ef', fg: theme.dark ? '#9ce8d9' : '#0b4f48', label: 'Present' },
    APPROVED: { bg: theme.dark ? '#0f3a34' : '#d7f5ef', fg: theme.dark ? '#9ce8d9' : '#0b4f48', label: 'Approved' },
    ABSENT: { bg: theme.dark ? '#40202a' : '#ffe4ea', fg: theme.dark ? '#ffb3c4' : '#8a1538', label: 'Absent' },
    REJECTED: { bg: theme.dark ? '#40202a' : '#ffe4ea', fg: theme.dark ? '#ffb3c4' : '#8a1538', label: 'Rejected' },
    PENDING: { bg: theme.dark ? '#3a2f14' : '#fdf1d6', fg: theme.dark ? '#f7d489' : '#5a4300', label: 'Pending' },
    LEAVE: { bg: colors.brandSoft, fg: colors.brandInk, label: 'Leave' },
    HALF_DAY_LEAVE: { bg: colors.brandSoft, fg: colors.brandInk, label: 'Half day' },
    HOLIDAY: { bg: theme.dark ? '#3a2f14' : '#fdf1d6', fg: theme.dark ? '#f7d489' : '#5a4300', label: 'Holiday' },
    WEEKEND: { bg: colors.surface2, fg: colors.ink3, label: 'Weekend' },
    UPCOMING: { bg: colors.surface2, fg: colors.ink3, label: 'Upcoming' },
    CANCELLED: { bg: colors.surface2, fg: colors.ink3, label: 'Cancelled' },
    OFFICE: { bg: theme.dark ? '#0f3a34' : '#d7f5ef', fg: theme.dark ? '#9ce8d9' : '#0b4f48', label: 'Office' },
    REMOTE: { bg: colors.brandSoft, fg: colors.brandInk, label: 'Remote' },
    HYBRID: { bg: theme.dark ? '#3a2f14' : '#fdf1d6', fg: theme.dark ? '#f7d489' : '#5a4300', label: 'Hybrid' },
    ACTIVE: { bg: theme.dark ? '#0f3a34' : '#d7f5ef', fg: theme.dark ? '#9ce8d9' : '#0b4f48', label: 'Active' },
    INACTIVE: { bg: colors.surface2, fg: colors.ink3, label: 'Inactive' },
  };
  const tone = tones[status] ?? { bg: colors.surface2, fg: colors.ink2, label: status };

  return (
    <View style={[styles.pill, { backgroundColor: tone.bg }]}>
      <Text variant="labelSmall" style={{ color: tone.fg }}>
        {tone.label}
      </Text>
    </View>
  );
}

export function EmptyState({
  icon = 'inbox-outline',
  title,
  message,
  action,
}: {
  icon?: string;
  title: string;
  message?: string;
  action?: ReactNode;
}) {
  const colors = useAppColors();
  return (
    <View style={styles.center}>
      <View style={[styles.iconBadgeLarge, { backgroundColor: colors.surface2 }]}>
        <Icon source={icon} size={28} color={colors.ink3} />
      </View>
      <Text variant="titleMedium" style={{ color: colors.ink, marginTop: spacing.md }}>
        {title}
      </Text>
      {message ? (
        <Text variant="bodySmall" style={{ color: colors.ink2, textAlign: 'center', marginTop: 4, maxWidth: 280 }}>
          {message}
        </Text>
      ) : null}
      {action ? <View style={{ marginTop: spacing.md }}>{action}</View> : null}
    </View>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const colors = useAppColors();
  return (
    <View style={styles.center}>
      <View style={[styles.iconBadgeLarge, { backgroundColor: colors.surface2 }]}>
        <Icon source="cloud-alert-outline" size={28} color={colors.ink3} />
      </View>
      <Text variant="titleMedium" style={{ color: colors.ink, marginTop: spacing.md }}>
        Could not load this
      </Text>
      <Text variant="bodySmall" style={{ color: colors.ink2, textAlign: 'center', marginTop: 4, maxWidth: 300 }}>
        {errorMessage(error)}
      </Text>
      {onRetry ? (
        <Button mode="outlined" onPress={onRetry} style={{ marginTop: spacing.md, borderRadius: radius.pill }}>
          Try again
        </Button>
      ) : null}
    </View>
  );
}

export function Loader({ label }: { label?: string }) {
  const colors = useAppColors();
  return (
    <View style={styles.center}>
      <ActivityIndicator />
      {label ? (
        <Text variant="bodySmall" style={{ color: colors.ink2, marginTop: spacing.sm }}>
          {label}
        </Text>
      ) : null}
    </View>
  );
}

export function Field(props: React.ComponentProps<typeof TextInput>) {
  return (
    <TextInput
      mode="outlined"
      autoCapitalize="none"
      style={[{ backgroundColor: 'transparent' }, props.style]}
      outlineStyle={{ borderRadius: radius.md }}
      {...props}
    />
  );
}

export type Option = { value: string; label: string; hint?: string };

export function SelectField({
  label,
  value,
  options,
  onChange,
  placeholder = 'Select',
  disabled,
}: {
  label: string;
  value: string | null;
  options: Option[];
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value);

  return (
    <View>
      <Menu
        visible={open}
        onDismiss={() => setOpen(false)}
        anchor={
          <Pressable onPress={() => !disabled && setOpen(true)}>
            <View pointerEvents="none">
              <TextInput
                mode="outlined"
                label={label}
                value={selected?.label ?? ''}
                placeholder={placeholder}
                editable={false}
                outlineStyle={{ borderRadius: radius.md }}
                right={<TextInput.Icon icon={open ? 'menu-up' : 'menu-down'} />}
              />
            </View>
          </Pressable>
        }
        anchorPosition="bottom"
        contentStyle={{ borderRadius: radius.md }}
      >
        <ScrollView style={{ maxHeight: 340 }}>
          {options.length === 0 ? (
            <Menu.Item title="Nothing to pick yet" disabled />
          ) : (
            options.map((option) => (
              <Menu.Item
                key={option.value}
                title={option.hint ? `${option.label} · ${option.hint}` : option.label}
                leadingIcon={option.value === value ? 'check' : undefined}
                onPress={() => {
                  onChange(option.value);
                  setOpen(false);
                }}
              />
            ))
          )}
        </ScrollView>
      </Menu>
    </View>
  );
}

export function PrimaryButton({
  children,
  onPress,
  loading,
  disabled,
  icon,
  style,
}: {
  children: ReactNode;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  icon?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Button
      mode="contained"
      onPress={onPress}
      loading={loading}
      disabled={disabled || loading}
      icon={icon}
      style={[{ borderRadius: radius.md }, style]}
      contentStyle={{ height: 52 }}
      labelStyle={{ fontSize: 15 }}
    >
      {children}
    </Button>
  );
}

export function SecondaryButton({
  children,
  onPress,
  icon,
  disabled,
  style,
}: {
  children: ReactNode;
  onPress: () => void;
  icon?: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Button
      mode="outlined"
      onPress={onPress}
      icon={icon}
      disabled={disabled}
      style={[{ borderRadius: radius.md }, style]}
      contentStyle={{ height: 46 }}
      labelStyle={{ fontSize: 14 }}
    >
      {children}
    </Button>
  );
}

export function InfoRow({ label, value }: { label: string; value: string }) {
  const colors = useAppColors();
  return (
    <View style={styles.infoRow}>
      <Text variant="bodySmall" style={{ color: colors.ink3 }}>
        {label}
      </Text>
      <Text variant="bodyMedium" style={{ color: colors.ink, flexShrink: 1, textAlign: 'right' }}>
        {value}
      </Text>
    </View>
  );
}

export function MenuRow({
  icon,
  title,
  subtitle,
  onPress,
  right,
  tone,
}: {
  icon: string;
  title: string;
  subtitle?: string;
  onPress?: () => void;
  right?: ReactNode;
  tone?: string;
}) {
  const colors = useAppColors();
  return (
    <TouchableRipple onPress={onPress} borderless style={{ borderRadius: radius.md }}>
      <View style={styles.menuRow}>
        <View style={[styles.iconBadge, { backgroundColor: colors.surface2 }]}>
          <Icon source={icon} size={19} color={tone ?? colors.ink2} />
        </View>
        <View style={styles.flex}>
          <Text variant="bodyLarge" style={{ color: colors.ink }}>
            {title}
          </Text>
          {subtitle ? (
            <Text variant="bodySmall" style={{ color: colors.ink3, marginTop: 1 }}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {right ?? <Icon source="chevron-right" size={20} color={colors.ink3} />}
      </View>
    </TouchableRipple>
  );
}

export function Divider({ inset = 0 }: { inset?: number }) {
  const colors = useAppColors();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.line, marginLeft: inset }} />;
}

export function SegmentedControl<T extends string>({
  value,
  options,
  onChange,
  scrollable = false,
}: {
  value: T;
  options: { value: T; label: string; icon?: string }[];
  onChange: (value: T) => void;
  scrollable?: boolean;
}) {
  const colors = useAppColors();
  const theme = useTheme();
  const content = options.map((option) => {
    const active = option.value === value;
    return (
      <TouchableRipple
        key={option.value}
        borderless
        onPress={() => onChange(option.value)}
        style={[styles.segment, { backgroundColor: active ? theme.colors.primary : 'transparent' }]}
      >
        <Row gap={6} style={{ justifyContent: 'center' }}>
          {option.icon ? (
            <Icon source={option.icon} size={16} color={active ? theme.colors.onPrimary : colors.ink2} />
          ) : null}
          <Text
            variant="labelMedium"
            style={{ color: active ? theme.colors.onPrimary : colors.ink2 }}
            numberOfLines={1}
          >
            {option.label}
          </Text>
        </Row>
      </TouchableRipple>
    );
  });

  if (scrollable) {
    return (
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {content}
      </ScrollView>
    );
  }

  return <View style={[styles.segmentTrack, { backgroundColor: colors.surface2 }]}>{content}</View>;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  headerRight: { paddingTop: 4 },
  card: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  sectionTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.xl,
    marginBottom: spacing.sm,
  },
  row: { flexDirection: 'row' },
  stat: {
    flex: 1,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.md,
  },
  iconBadge: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBadgeLarge: {
    width: 64,
    height: 64,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    alignSelf: 'flex-start',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xxxl,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.lg,
    paddingVertical: 7,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  segmentTrack: {
    flexDirection: 'row',
    borderRadius: radius.pill,
    padding: 4,
    gap: 4,
  },
  segment: {
    flex: 1,
    borderRadius: radius.pill,
    paddingVertical: 9,
    paddingHorizontal: 12,
  },
});
