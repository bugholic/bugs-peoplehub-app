# PeopleHub mobile: STAR log

Append-only.

## 2026-12-30: Combining leave types made an explicit choice

- **Situation:** the phone offered "Combine leave types" only when a balance was short, and changing a date threw the split away.
- **Task:** match the web, where combining is now always offered, and keep it working offline.
- **Action:** replaced the draft tied to the preview query with plain `parts` state, and let the editor list types without a preview so it also opens offline.
- **Result:** typecheck and lint are clean, and the web's 6 `initialParts` tests pass against the mobile copy. Not run on a device.

## 2026-12-30: One tag builds on EAS and publishes the release

- **Situation:** Android releases were built on EAS and published by hand. The existing GitHub workflow built with Gradle, had no secrets configured and had never run.
- **Task:** make a `release` tag raise the version, build on EAS and publish on GitHub, without breaking in-app updates.
- **Action:** added `release-eas.yml` and `scripts/next-version.js`. The version is counted from the last published release rather than from `app.json`, so a failed run can be repeated. The APK's certificate and version are checked before publishing, and `version.json` is made from the APK itself. The version commit comes last.
- **Result:** `actionlint` passes, the version script gave the expected result for patch, rollover and hand-raised versions, and the certificate check value matches the published 1.0.11 APK. The commit step was rehearsed on a throwaway clone. The whole workflow has not run yet, because its secrets are not set.

## 2026-12-30: Events tab rebuilt as a feed

- **Situation:** the Events tab showed birthdays, anniversaries, announcements and tags as separate sections with a month switcher, while the web had become one feed.
- **Task:** give the phone the same feed while keeping it readable from the offline cache.
- **Action:** ported `buildEventFeed()`, added `useEventMonths` to read a growing list of months from SQLite, and split the screen into post, form and tag dialog components. Narrowed invalidation to the current month so an edit doesn't refetch every cached month.
- **Result:** Typecheck, `expo lint` and `expo export -p android` pass. The screen was rendered in headless Chrome through `react-native-web` with stubbed data: feed, dark mode, posting, editing, tag dialog, earlier posts and missing months offline. Not run on a device or against the real API, and no build was released.

## 2026-12-30: Events tab, Team under the punch card and live Office chip

- **Situation:** the mobile app had no company Events surface, Team sat below other cards on Home, People was one of five tabs, and the punch card showed a work mode only after a persisted punch.
- **Task:** mirror the web Events feature (birthdays, work anniversaries, tagged announcements with editable tags), put Team directly below the punch card with the direct manager included, keep `/people` reachable, and show the live geofence mode immediately.
- **Action:** added `EventsMonth`/event types to `lib/types.ts`, built `(tabs)/events.tsx` on `useLocalQuery`/`useOnlineApi` (invalidating `/api/events`), added the Events tab metadata and hid People with `href: null` while adding a More row and `/employees` → `/people` link mapping; merged `ReportsStatus.manager` into the Home Team list; updated `PunchCard` to prefer `AppLocationProvider` detection over `today.workMode` and render a green Office chip; added `/api/events?month=` to sync warmup and regenerated typed routes.
- **Result:** `npx tsc --noEmit` and `npx expo lint` clean in `mobile/`, `npx tsc --noEmit` and `npm run lint` clean (0 errors) in `peoplehub/`, 219 web tests passed / 148 skipped (41 files passed, 9 skipped). Not run on a device or emulator; no new native build was produced.

## 2026-12-29: Detect office or remote when the app opens

- **Situation:** the punch card gave no indication of whether the phone was inside an office geofence until after a punch, because location was fetched only on the punch tap.
- **Task:** fetch location on every app open and foreground resume, match it to the office geofences, and show whether the person is at an office or remote without changing the server's authority over recorded punches.
- **Action:** added `src/lib/geo.ts` (port of the server's haversine `matchOffice`), `src/hooks/use-app-location.tsx` (`AppLocationProvider`/`useAppLocation`, `AppState` foreground trigger, `Accuracy.Balanced` fix with a 15 s timeout, first-run permission prompt), pre-cached `/api/locations` in `warmupKeys()`, mounted the provider in `src/app/(app)/_layout.tsx`, and showed the detection on `PunchCard` with a pull-to-refresh hook on Home.
- **Result:** `npx tsc --noEmit` and `npx expo lint` clean. Not run on a device.

## 2026-12-24: Check in from the home screen widget without opening the app

- **Situation:** the Android widget's button opened the app for every punch. The recorded reason was that a background punch needs the background location permission. Testing also showed the app had never updated the widget.
- **Task:** punch from the widget with the app closed, without a new location permission and without creating false remote-work records.
- **Action:** used Android's exemption for foreground services started from a widget tap. Added `modules/widget-punch` (a `location` service running a headless JS task), a config plugin that hooks the provider expo-widgets generates, and `src/lib/widget-punch.ts` on top of the existing punch outbox. Moved task registration to `index.ts`, because expo-router loads no layout in a headless start. Tracing a widget stuck on "Checking in…" led to Metro resolving `attendance-widget.ts` (a no-op) before `attendance-widget.android.tsx`; renamed it to `.tsx`.
- **Result:** on an Android 17 emulator with a debug build and a mock API, a tap on a force-stopped app checked in while the launcher stayed in front. Check-out, an offline punch (queued), a server refusal and a removed location permission (nothing recorded, no crash) also behaved as designed.

## 2026-12-28: In-app updates and push notifications for an app outside the stores

- **Situation:** the APK is passed on directly, so nobody was told about new versions, and notifications only showed while the app was open.
- **Task:** download and install updates inside the app, and deliver notifications to the phone, without losing sign-ins or unsynced punches.
- **Action:** the release workflow writes `version.json` from the built APK and the web app serves it. The app downloads with progress, checks the SHA-256 and hands a `content://` URI to Android's installer, with a blocking screen for unsupported versions. Push uses Expo tokens registered per session.
- **Result:** on an emulator a debug build updated itself from 1.0.7 to 1.0.8 with the sign-in kept; cancelling and resuming worked and the finished download was reused. The test showed two extra steps on a first update: Android's permission screen and a Play Protect prompt. Push delivery is not tested yet, because the Firebase project doesn't exist.
