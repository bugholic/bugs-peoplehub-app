import { StyleSheet } from 'react-native';
import { Icon, BottomNavigation, Text, useTheme } from 'react-native-paper';
import type { BottomTabBarProps } from 'expo-router/js-tabs';

import { useAppColors } from '@/theme';

const ROUTES: Record<string, { title: string; icon: string; iconFocused: string }> = {
  index: { title: 'Home', icon: 'home-variant-outline', iconFocused: 'home-variant' },
  attendance: { title: 'Attendance', icon: 'calendar-check-outline', iconFocused: 'calendar-check' },
  leave: { title: 'Leave', icon: 'beach', iconFocused: 'beach' },
  people: { title: 'People', icon: 'account-group-outline', iconFocused: 'account-group' },
  more: { title: 'More', icon: 'dots-horizontal-circle-outline', iconFocused: 'dots-horizontal-circle' },
};

export function AppTabBar({ state, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const colors = useAppColors();
  const theme = useTheme();

  return (
    <BottomNavigation.Bar
      navigationState={state}
      safeAreaInsets={{ bottom: insets.bottom }}
      shifting={false}
      labeled
      activeColor={theme.colors.onSecondaryContainer}
      inactiveColor={colors.ink3}
      style={[styles.bar, { backgroundColor: colors.surface, borderTopColor: colors.line }]}
      activeIndicatorStyle={{ backgroundColor: theme.colors.secondaryContainer }}
      onTabPress={({ route, preventDefault }) => {
        preventDefault();
        const event = emitter.emit({
          type: 'tabPress',
          target: route.key,
          canPreventDefault: true,
        });
        if (!event.defaultPrevented) navigateToTab(route.key);
      }}
      renderIcon={({ route, focused, color }) => {
        const meta = ROUTES[route.name];
        return <Icon source={focused ? meta?.iconFocused : meta?.icon} size={24} color={color} />;
      }}
      renderLabel={({ route, color }) => {
        const meta = ROUTES[route.name];
        return (
          <Text variant="labelSmall" style={{ color, marginTop: 2 }}>
            {meta?.title ?? route.name}
          </Text>
        );
      }}
      getLabelText={({ route }) => ROUTES[route.name]?.title ?? route.name}
    />
  );
}

const styles = StyleSheet.create({
  bar: {
    borderTopWidth: StyleSheet.hairlineWidth,
    elevation: 0,
  },
});
