import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import { Icon, Text } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { radius, spacing, useAppColors } from '@/theme';

type Tone = 'success' | 'error' | 'info';
type ToastItem = { id: number; tone: Tone; text: string };

type ToastApi = {
  success: (text: string) => void;
  error: (text: string) => void;
  info: (text: string) => void;
  dismiss: () => void;
};

const ToastContext = createContext<ToastApi | null>(null);

const DURATION: Record<Tone, number> = { success: 3000, info: 3500, error: 5000 };
const ICON: Record<Tone, string> = {
  success: 'check-circle-outline',
  error: 'alert-circle-outline',
  info: 'information-outline',
};

/**
 * One app-wide toast host, mounted once above the navigator. Screens call `useToast()` instead of
 * each owning a Paper <Snackbar> + string state. A new toast replaces the current one (keyed by id,
 * so the enter animation and auto-dismiss timer restart), it floats under the status bar so the
 * keyboard / tab bar never cover it, and tone (success / error / info) drives color + icon.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [item, setItem] = useState<ToastItem | null>(null);
  const counter = useRef(0);

  const show = useCallback((tone: Tone, text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    counter.current += 1;
    setItem({ id: counter.current, tone, text: trimmed });
    AccessibilityInfo.announceForAccessibility(trimmed);
  }, []);

  const api = useMemo<ToastApi>(
    () => ({
      success: (text) => show('success', text),
      error: (text) => show('error', text),
      info: (text) => show('info', text),
      dismiss: () => setItem(null),
    }),
    [show],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      {item ? <ToastView key={item.id} item={item} onDismiss={() => setItem((cur) => (cur?.id === item.id ? null : cur))} /> : null}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx;
}

function ToastView({ item, onDismiss }: { item: ToastItem; onDismiss: () => void }) {
  const colors = useAppColors();
  const insets = useSafeAreaInsets();
  const [progress] = useState(() => new Animated.Value(0));

  const tint = item.tone === 'success' ? colors.good : item.tone === 'error' ? colors.bad : colors.brandInk;
  const fill = item.tone === 'success' ? colors.goodSoft : item.tone === 'error' ? colors.badSoft : colors.brandSoft;

  const close = useCallback(() => {
    Animated.timing(progress, { toValue: 0, duration: 160, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(
      ({ finished }) => finished && onDismiss(),
    );
  }, [onDismiss, progress]);

  useEffect(() => {
    Animated.timing(progress, { toValue: 1, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    const timer = setTimeout(close, DURATION[item.tone]);
    return () => clearTimeout(timer);
  }, [close, item.tone, progress]);

  return (
    <View pointerEvents="box-none" style={[styles.host, { top: insets.top + spacing.sm }]}>
      <Animated.View
        style={{
          opacity: progress,
          transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [-16, 0] }) }],
        }}
      >
        <Pressable
          onPress={close}
          accessibilityRole="alert"
          accessibilityHint="Tap to dismiss"
          style={[styles.toast, { backgroundColor: fill, borderColor: tint }]}
        >
          <Icon source={ICON[item.tone]} size={20} color={tint} />
          <Text variant="bodyMedium" style={[styles.text, { color: colors.ink }]}>
            {item.text}
          </Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  host: { position: 'absolute', left: spacing.lg, right: spacing.lg, zIndex: 1000, elevation: 1000, alignItems: 'center' },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    maxWidth: 520,
    width: '100%',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth * 2,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  text: { flex: 1 },
});
