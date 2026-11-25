import { useSSO } from '@clerk/expo/experimental';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';

import { AuthScaffold } from '@/components/auth-scaffold';
import { PrimaryButton } from '@/components/ui';
import { clerkMessage } from '@/lib/clerk-errors';
import { useAppColors, spacing } from '@/theme';

// Closes the auth popup on web when Clerk redirects back; no-op on native.
WebBrowser.maybeCompleteAuthSession();

/** Android: pre-start the Custom Tab so the Google page opens without a cold-start delay. */
function useWarmUpBrowser() {
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    WebBrowser.warmUpAsync().catch(() => undefined);
    return () => {
      WebBrowser.coolDownAsync().catch(() => undefined);
    };
  }, []);
}

export default function SignInScreen() {
  useWarmUpBrowser();
  const colors = useAppColors();
  const { startSSOFlow } = useSSO();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function signInWithGoogle() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      // Opens Google in a browser session; on success the hook creates the account if needed
      // (sign-up transfer) and activates the session, which flips the Stack.Protected guards.
      const { createdSessionId, authSessionResult } = await startSSOFlow({
        strategy: 'oauth_google',
        oidcPrompt: 'select_account',
      });
      if (!createdSessionId && authSessionResult?.type === 'success') {
        setError('Google sign-in needs another step that the app does not support. Try again or contact your admin.');
      }
      // type 'cancel' / 'dismiss': the user closed the browser, nothing to report.
    } catch (err) {
      setError(clerkMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthScaffold title="Welcome" subtitle="Sign in with the Google account your organization invited.">
      {error ? (
        <View style={[styles.error, { backgroundColor: colors.surface2 }]}>
          <Text variant="bodySmall" style={{ color: colors.ink2 }}>
            {error}
          </Text>
        </View>
      ) : null}
      <PrimaryButton onPress={signInWithGoogle} loading={busy} icon="google">
        Continue with Google
      </PrimaryButton>
      <Text variant="bodySmall" style={[styles.note, { color: colors.ink3 }]}>
        First time here? Signing in with Google creates your account.
      </Text>
    </AuthScaffold>
  );
}

const styles = StyleSheet.create({
  error: { borderRadius: 12, padding: spacing.md },
  note: { textAlign: 'center' },
});
