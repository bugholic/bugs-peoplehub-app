import { Redirect } from 'expo-router';

/**
 * Target of Clerk's OAuth redirect (peoplehub://sso-callback). The browser auth session
 * consumes the URL, but Android can also deliver it to the app as a deep link; this route
 * keeps that from landing on "Unmatched route" and sends the user to the app root, where
 * the Stack.Protected guards pick sign-in / select-org / (app).
 */
export default function SsoCallback() {
  return <Redirect href="/" />;
}
