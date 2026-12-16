import { Stack } from 'expo-router';

import { MeProvider } from '@/hooks/use-me';

export default function AppLayout() {
  return (
    <MeProvider>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="employee/[id]" />
        <Stack.Screen name="employee/new" options={{ presentation: 'modal' }} />
        <Stack.Screen name="org-chart" />
        <Stack.Screen name="structure" />
        <Stack.Screen name="organization" />
        <Stack.Screen name="organization-settings" />
        <Stack.Screen name="office-locations" />
        <Stack.Screen name="holidays" />
        <Stack.Screen name="leave/apply" options={{ presentation: 'modal' }} />
        <Stack.Screen name="attendance/regularize" options={{ presentation: 'modal' }} />
      </Stack>
    </MeProvider>
  );
}
