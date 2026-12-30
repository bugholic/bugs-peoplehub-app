# PeopleHub mobile: decisions

Append-only. To reverse a decision, add a new entry that supersedes it. Decisions that also bind the server are in `../peoplehub/docs/DEVLOG.md` §2.

## 2026-12-30: JavaScript-only changes ship over the air

- **Context:** every change, however small, needed a new APK of about 126 MB that each person had to install.
- **Decision:** add `expo-updates` with the `fingerprint` runtime version, published only by the `ota` tag's workflow. The workflow refuses when the fingerprint differs from the released APK's, which the release workflows now write into `version.json`. The APK updater stays for native changes.
- **Alternatives:** the `appVersion` policy (a native change without a version bump would reach APKs that can't run it); `eas update` by hand (from Windows, CRLF gives another fingerprint, and `--environment` makes it ignore `.env`); reloading as soon as an update is downloaded (could interrupt a punch).
- **Tradeoffs:** two ways to release. An update runs only at the second cold start. Harmless edits such as a `package.json` script also change the fingerprint and need an APK. EAS Update has its own plan limits.

## 2026-12-30: Combining leave types is always offered

- **Context:** the button appeared only when the chosen type's balance was short, and changing a date discarded the split (web D-72).
- **Decision:** show it whenever there are two or more leave types. `parts` is its own state instead of a draft tied to the preview query, and the type and duration fields are hidden while combining.
- **Alternatives:** splitting again after every date change (overwrites the days already typed).
- **Tradeoffs:** the days must be corrected by hand after a date change. `initialParts` exists in both repos and is tested only in the web one.

## 2026-12-30: The `release` tag ships an EAS build with an automatic version

- **Context:** 1.0.10 and 1.0.11 were built on EAS and released by hand, with a hand-made `version.json`. The owner wants one tag to do it all.
- **Decision:** `release-eas.yml` counts the version from the last published release, waits for the EAS build, publishes to `bugholic/bugs-peoplehub`, and commits `app.json` last. Supersedes raising `version` by hand before each EAS build.
- **Alternatives:** EAS `autoIncrement` (it can't raise `version`, and our `versionCode` is derived from it); committing the version before the build (leaves a commit behind when a build fails); publishing on this repo with the built-in token (installed apps look at the web repo).
- **Tradeoffs:** the job waits for EAS, queue included, and stops after 3 hours. The `release` tag moves, so it needs a force push; the lasting tag is `android-vX.Y.Z` on the web repo. Publishing needs a personal access token that expires. EAS builds all four CPU types, so the APK is larger than the arm64 one.

## 2026-12-30: The Events tab is one feed, like the web

- **Context:** the owner wants Events to read like social media posts, without groups (web D-71).
- **Decision:** merge birthdays, work anniversaries and announcements with `buildEventFeed()`, newest first. Celebrations appear on the day. Earlier months are read through `useEventMonths`, and writes invalidate only the current month's key.
- **Alternatives:** sharing the web's file (the repos have no shared package); invalidating `/api/events` as before (refetches every cached month, up to 12 requests per edit).
- **Tradeoffs:** no list of upcoming birthdays; the feed logic exists in both repos and is tested only in the web one; earlier months need a connection the first time.

## 2026-12-30: People moves into More and Events gets a bottom tab

- **Context:** the owner wanted Events on the phone and Team directly under the punch card; the existing five-tab bar had no room without hiding a tab.
- **Decision:** replace the People tab with an Events tab, hide `(tabs)/people.tsx` with `href: null` while keeping the `/people` route, and add a People row in More that navigates to `/people`. Team is rendered directly below `PunchCard` and merges `manager` from `GET /api/attendance/reports` (deduped by id). `PunchCard` shows the live geofence result with a green Office chip and drops the late-check-in/duplicate-location lines.
- **Alternatives:** a sixth tab (too crowded), moving Events under More (the owner asked for a tab), removing `/people` (breaks deep links and notifications), showing only persisted `today.workMode` (stale until the next punch).
- **Tradeoffs:** People is one extra tap away; the live chip can disagree with the next punch if the phone moves, and the server still decides recorded punches. Existing links to `/employees` map to `/people`.

## 2026-12-30: Brand and release assets use PeopleHub

- **Context:** the product name was spelled "PeoplesHub" in the app, Android project and release workflow.
- **Decision:** rename to "PeopleHub"; release assets are `peoplehub.apk` and `peoplehub-<version>.apk`, and downloaded updates are cached as `peoplehub-<versionCode>.apk`.
- **Alternatives:** keep the old APK filename so old links keep working (the GitHub release URL lives in `version.json`, so existing installs pick up the new name from the next release).
- **Tradeoffs:** links pointing directly at `releases/latest/download/peopleshub.apk` break on the next release; `version.json` from earlier releases still points at the old name.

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

## 2026-12-28: The app downloads and installs its own updates

- **Context:** the APK is handed out directly, so no store updates it. The owner chose an in-app download over opening the browser.
- **Decision:** download to the cache, verify SHA-256, open Android's installer. The version comes from our API, which reads `version.json` from the GitHub release.
- **Alternatives:** a browser download (no extra permission, but the person has to find and open the file); asking the GitHub API from each phone (60 requests an hour per IP, shared by an office); `expo-updates` (JavaScript changes only, could be added later).
- **Tradeoffs:** `REQUEST_INSTALL_PACKAGES` would need justifying on Google Play. Android always asks the person to confirm. The whole APK is downloaded each time.

## 2026-12-28: Expo push service

- **Context:** notifications were only polled while the app was open.
- **Decision:** Expo push tokens, sent from the server's `notify()`.
- **Alternatives:** FCM directly (no third party, but service account signing and a separate APNs path on our server).
- **Tradeoffs:** titles and bodies pass through Expo and Google. A phone gets pushes only for the organization that is active on it. The app asks for permission right after sign-in, once.

## 2026-12-28: EAS uses the same signing key as local and GitHub builds

- **Decision:** the default EAS Android credentials now hold the PeopleHub upload key (SHA-256 `DA:5A:4C:87…32:74`), replacing the key EAS had (`8C:75:D2:C9…24:62`).
- **Context:** Android only installs an update signed with the same key, so an EAS build could not update an installed app.
- **Alternatives:** a second EAS credentials set (rejected: builds use the default one).
- **Tradeoffs:** Expo now holds a copy of the key. Apps installed from earlier EAS builds signed with the old key can't be updated and must be reinstalled. The old key is backed up outside the repo.

## 2026-12-28: EAS production builds an APK with the app's own version code

- **Decision:** `eas.json` uses `appVersionSource: "local"` without `autoIncrement`, and `buildType: "apk"` for `production`. `version` in `app.json` is now 1.0.7 instead of 1.0.0.
- **Context:** the updater compares version codes derived from the version (1.0.7 is 10007). EAS's own counter ignores that scheme, and an AAB can't be installed directly.
- **Alternatives:** `APP_VERSION` in `eas.json` (rejected: a second place to maintain).
- **Tradeoffs:** `version` in `app.json` must be raised by hand before each EAS build. GitHub releases still take it from the tag.

## 2026-12-28: The opening animation continues from the native splash

- **Context:** the logo should animate when the app opens, but Android always shows its own static splash until JavaScript is ready.
- **Decision:** the native splash shows the mark at 18% opacity on the app's canvas colour (light and dark); `LogoSplash` then draws the full mark over it in the same place. Logo design: web D-62.
- **Alternatives:** the full logo on the native splash (it would vanish and redraw); an empty native splash (looks stuck on slow starts); Lottie (a new dependency for one line and three circles).
- **Tradeoffs:** every cold start takes about 2.2 s more before the app can be used, although it loads underneath. The size and colours are kept in step by hand. Skipped with reduced motion.

## 2026-12-29: Detect office or remote when the app opens, but let the server decide punches

- **Context:** the punch card only showed a work mode after a punch, and the app fetched location only when the punch button was tapped. The owner asked for a location fetch every time the app opens so office vs remote can be detected.
- **Decision:** `AppLocationProvider` fetches a balanced foreground fix on cold start, every foreground resume and pull-to-refresh, matches it against cached `/api/locations` geofences using the server's haversine rule (`src/lib/geo.ts`), and shows the result on `PunchCard`. The server still decides and stores each punch's mode from the coordinates sent at punch time.
- **Alternatives:** reusing the app-open fix for the punch (stale if the app stayed open while the person moved); deciding the mode on the client (the API must stay authoritative, and the widget and offline outbox also send coordinates); fetching with no UI (the work would be invisible).
- **Tradeoffs:** the label can disagree with the subsequent punch if the person moves or the fix changes before tapping; it refreshes only on open, resume and pull-to-refresh, not continuously. The permission prompt appears on first open instead of on the first punch. An offline first open without cached office locations shows the unavailable state.

## 2026-12-28: The attendance log is a sideways-scrolling table, as on the web

- **Context:** the log had the web's data and order but its own compact rows. The owner wants it to look the same as the web.
- **Decision:** the web's six columns in the web's order, at fixed widths inside a horizontal `ScrollView` (`LogTable` in `(tabs)/attendance.tsx`), plus the web's dot stat tiles.
- **Alternatives:** keeping the compact rows, which fit the screen without scrolling (rejected by the owner).
- **Tradeoffs:** later columns need a sideways scroll on a phone, as they do on the web there. Widths are fixed by hand, so a longer label needs a wider column. Home keeps the icon tiles.

## 2026-12-28: The attendance log lists the newest day first

- **Context:** the log ran oldest first like the web, so late in the month today was at the bottom of a long table.
- **Decision:** sort descending by date in `MyAttendance` (`(tabs)/attendance.tsx`), at the owner's request. Supersedes only the row order implied by "The attendance log is a sideways-scrolling table, as on the web".
- **Alternatives:** keeping the web's order (rejected by the owner).
- **Tradeoffs:** the row order differs from the web, which the owner wants to keep oldest first.
