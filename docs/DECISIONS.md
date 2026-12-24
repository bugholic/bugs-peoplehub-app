# PeoplesHub mobile: decisions

Append-only. To reverse a decision, add a new entry that supersedes it. Decisions that also bind the server are in `../peoplehub/docs/DEVLOG.md` §2.

## 2026-12-24: Better Auth replaces Clerk

- **Context:** the web and API moved on 2026-12-23; the app still used Clerk through a bearer-token bridge (web D-41).
- **Decision:** `@better-auth/expo`, with the session cookie sent by hand on each request.
- **Alternatives:** keep the bridge (two auth systems, and new users don't exist in Clerk); Better Auth's bearer plugin (a second credential path on the server, when `getRequestIdentity()` already accepts the cookie).
- **Tradeoffs:** everyone signs in once more, a new native build is needed, and the web must be deployed first. The bridge stays until old APKs are gone.

## 2026-12-24: The web's phone design, with bottom tabs

- **Context:** the app had its own indigo Material look; the request was the web's phone UI with mobile-first tabs instead of the sidebar.
- **Decision:** port the web tokens, components and scenes; keep the five tabs; put the sidebar's admin links under More.
- **Alternatives:** a WebView (no offline use); a drawer (explicitly not wanted).
- **Tradeoffs:** translucent cards are flattened to solid colours, because per-card blur is slow in Android lists. The font stays Google Sans (an earlier choice here) while the web uses Geist.

## 2026-12-24: Gate by permission and plan module, not role

- **Context:** custom roles and configurable Manager/Member rights make the role name unreliable.
- **Decision:** `can()` and `has()`; `isManager` removed.
- **Tradeoffs:** the UI can be briefly out of date after a role change, until `/api/me` refreshes. The API enforces rights either way.

## 2026-12-24: Combined leave works offline

- **Context:** splitting a request across leave types normally relies on the server preview.
- **Decision:** a new outbox kind `leave.applyCombined`; when the preview can't be fetched, days are estimated on the phone.
- **Alternatives:** make combined leave online only.
- **Tradeoffs:** the estimate ignores holidays and custom week-offs, so the server can still reject the request at sync; it then shows as "not accepted".

## 2026-12-24: The widget opens the app to punch

- **Context:** a punch without a location is recorded as remote work and sent to HR, and Android doesn't give a while-in-use location to an app that isn't on screen.
- **Decision:** the widget button is a deep link with a one-time key; `/punch` does the check-in in the foreground. Built with `expo-widgets`.
- **Alternatives:** punching in the background from the widget (needs `ACCESS_BACKGROUND_LOCATION`, or creates false remote requests); `react-native-android-widget` (runs app JS on tap, but third-party and Android only).
- **Tradeoffs:** the app opens for a moment on each tap. The widget shows "Since 09:30", not a running timer. Changes made on the web appear after the app or the background task syncs. Android only for now: iOS needs a bundle identifier and an app group.

## 2026-12-24: Developer options block check-in and check-out

- **Context:** fake GPS apps need Developer options. The owner chose blocking over a warning.
- **Decision:** refuse the punch when Developer options are on or the fix is mocked.
- **Alternatives:** warn only; block mocked fixes only.
- **Tradeoffs:** people who keep USB debugging on must turn it off to punch. It is a client-side deterrent: rooted phones can hide both signals, older app versions and the web don't check, and denying location still gives a remote punch for HR to review.

## 2026-12-24: The widget punches in the background

- **Supersedes:** "The widget opens the app to punch".
- **Context:** that entry assumed a background punch needs `ACCESS_BACKGROUND_LOCATION`. Android exempts foreground services started by interacting with the app's widget: they get the while-in-use location.
- **Decision:** a tap starts a `location` foreground service that runs a headless JS task and reuses the punch outbox. Without a location nothing is recorded and the button opens the app.
- **Alternatives:** punching in native Kotlin (duplicates the outbox, auth and state rules); an invisible activity (briefly takes over the screen); `react-native-android-widget` (a second widget library).
- **Tradeoffs:** a config plugin rewrites a file expo-widgets generates, so it must be rechecked on Expo upgrades (prebuild fails if the file changed). Adds `FOREGROUND_SERVICE_LOCATION`, which Google Play asks to have declared. A cold start takes a few seconds; the punch keeps the time of the tap.

## 2026-12-24: The phone's own toast

- **Context:** the custom toast was too wide, and the owner asked for the native one.
- **Decision:** `ToastAndroid`; text longer than about two lines goes to a native alert, because Android 12+ cuts toasts off there. iOS has no toast, so it uses an alert.
- **Alternatives:** a narrower custom toast (explicitly not wanted).
- **Tradeoffs:** no colour or icon per tone, and the system sets the position.
