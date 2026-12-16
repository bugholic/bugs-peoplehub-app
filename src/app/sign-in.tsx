import { isClerkAPIResponseError, useAuth, useClerk } from '@clerk/expo';
import { useSSO } from '@clerk/expo/experimental';
import { Redirect } from 'expo-router';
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

function isSessionExists(error: unknown): boolean {
  return isClerkAPIResponseError(error) && error.errors.some((e) => e.code === 'session_exists');
}

export default function SignInScreen() {
  useWarmUpBrowser();
  const colors = useAppColors();
  const { startSSOFlow } = useSSO();
  const clerk = useClerk();
  const { isSignedIn } = useAuth({ treatPendingAsSignedOut: false });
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
      if (isSessionExists(err)) {
        // The OAuth round trip already produced a session on this device but it was never made active.
        // Activate it instead of surfacing "You're already signed in"; the guards then route onward.
        const sessionId = clerk.session?.id ?? clerk.client?.lastActiveSessionId ?? clerk.client?.sessions[0]?.id;
        if (sessionId) {
          try {
            await clerk.setActive({ session: sessionId });
            return;
          } catch (activateErr) {
            setError(clerkMessage(activateErr));
            return;
          }
        }
      }
      setError(clerkMessage(err));
    } finally {
      setBusy(false);
    }
  }

  // Belt and braces: if a session exists while this screen is mounted, leave it.
  if (isSignedIn) return <Redirect href="/" />;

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
