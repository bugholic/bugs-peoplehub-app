import { ClerkProvider, useAuth } from '@clerk/expo';
import { tokenCache } from '@clerk/expo/token-cache';
import {
  BricolageGrotesque_600SemiBold,
  BricolageGrotesque_700Bold,
} from '@expo-google-fonts/bricolage-grotesque';
import {
  HankenGrotesk_400Regular,
  HankenGrotesk_500Medium,
  HankenGrotesk_600SemiBold,
} from '@expo-google-fonts/hanken-grotesk';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { StyleSheet, Text, View, useColorScheme } from 'react-native';
import { PaperProvider } from 'react-native-paper';

import { darkTheme, lightTheme, palette } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

const publishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY;
// Production on *.vercel.app: Clerk's Frontend API is served through the web app at /__clerk.
// Browsers detect that from the hostname; a native app can't, so it is set explicitly.
const proxyUrl = process.env.EXPO_PUBLIC_CLERK_PROXY_URL?.trim() || undefined;

export default function RootLayout() {
  const scheme = useColorScheme();
  const dark = scheme === 'dark';
  const [fontsLoaded] = useFonts({
    HankenGrotesk_400Regular,
    HankenGrotesk_500Medium,
    HankenGrotesk_600SemiBold,
    BricolageGrotesque_600SemiBold,
    BricolageGrotesque_700Bold,
  });

  if (!publishableKey) {
    return (
      <View style={[styles.missing, { backgroundColor: palette.light.canvas }]}>
        <StatusBar style="dark" />
        <Text style={styles.missingTitle}>Missing Clerk key</Text>
        <Text style={styles.missingBody}>
          Set EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY in mobile/.env and restart the dev server.
        </Text>
      </View>
    );
  }

  return (
    <ClerkProvider publishableKey={publishableKey} proxyUrl={proxyUrl} tokenCache={tokenCache}>
      <PaperProvider theme={dark ? darkTheme : lightTheme}>
        <StatusBar style={dark ? 'light' : 'dark'} />
        <RootNavigator fontsLoaded={fontsLoaded} dark={dark} />
      </PaperProvider>
    </ClerkProvider>
  );
}

function RootNavigator({ fontsLoaded, dark }: { fontsLoaded: boolean; dark: boolean }) {
  // A freshly created session can be `pending` (a session task such as choose-organization is
  // outstanding). Clerk reports pending sessions as signed out by default, which kept the user on
  // <SignIn/> with "already signed in" on retry. Treat them as signed in so they reach select-org.
  const { isLoaded, isSignedIn, orgId } = useAuth({ treatPendingAsSignedOut: false });
  const ready = fontsLoaded && isLoaded;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => undefined);
  }, [ready]);

  if (!ready) return null;

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: dark ? palette.dark.canvas : palette.light.canvas },
        animation: 'fade',
      }}
    >
      <Stack.Protected guard={!isSignedIn}>
        <Stack.Screen name="sign-in" />
      </Stack.Protected>
      <Stack.Screen name="sso-callback" />
      <Stack.Protected guard={Boolean(isSignedIn && !orgId)}>
        <Stack.Screen name="select-org" />
      </Stack.Protected>
      <Stack.Protected guard={Boolean(isSignedIn && orgId)}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
    </Stack>
  );
}

const styles = StyleSheet.create({
  missing: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 8 },
  missingTitle: { fontFamily: 'BricolageGrotesque_700Bold', fontSize: 22, color: palette.light.ink },
  missingBody: { fontSize: 14, color: palette.light.ink2, textAlign: 'center' },
});
