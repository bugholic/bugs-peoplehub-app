# PeopleHub mobile

Expo (SDK 58) client for the PeopleHub Next.js app in `../peoplehub`. It talks to the same `/api/*` routes with Clerk session tokens — there is no separate backend.

## Run it

```bash
npm install
npx expo start
```

The web app must be running on port 3000:

```bash
cd ../peoplehub
npm run dev
```

Default API target is `http://10.0.2.2:3000` on Android and `http://localhost:3000` elsewhere. Override with `EXPO_PUBLIC_API_URL` in `.env` (a LAN IP for a physical device, or a deployed URL).

## Build an APK locally

The deployed API is set in `.env` (`EXPO_PUBLIC_API_URL=https://bugs-peoplehub.vercel.app`) and baked into the bundle at build time, so check it before building.

```bash
npm run build:apk             # arm64-v8a only (~39 MB), for any 64-bit Android phone
npm run build:apk:universal   # all 4 CPU architectures (~107 MB), incl. 32-bit phones and x86 emulators
```

Output: `android/app/build/outputs/apk/release/app-release.apk` (each build overwrites it).

Both scripts call `scripts/build-apk.js`, which runs `gradlew assembleRelease` (`gradlew.bat` on Windows, `./gradlew` on macOS/Linux). Before that it runs `expo prebuild -p android` — so `app.json` changes (name, icons, splash, permissions) reach the native project — but only when `android/` is missing or `app.json`, `package.json` or `assets/` changed since the last prebuild. Prebuild wipes and recreates `android/`, Gradle output included, so a build after it takes ~20 min; a build without it takes well under a minute for JS-only changes. Force it with `node scripts/build-apk.js --prebuild`.

`android/` is generated — never edit it by hand.

Requirements:

- JDK 17+ on `PATH` or in `JAVA_HOME`.
- Android SDK. If `ANDROID_HOME` is unset the script uses the default location (`%LOCALAPPDATA%\Android\Sdk` on Windows, `~/Library/Android/sdk` on macOS, `~/Android/Sdk` on Linux).

Manual equivalent: `cd android && gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a` (drop the flag for a universal APK).

Install on a USB-connected phone: `adb install -r android/app/build/outputs/apk/release/app-release.apk`.

The release build is signed with the debug keystore — fine for sideloading, not for Google Play (Play needs an AAB, `gradlew bundleRelease`, signed with your own upload key).

## Clerk setup

`.env` needs the instance's **publishable** key:

```
EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
EXPO_PUBLIC_APP_TZ=Asia/Kolkata
```

Do not copy `CLERK_SECRET_KEY` into this app.

In the Clerk dashboard:

1. Enable the **Native API** (Configure → Native applications). `@clerk/expo` needs it.
1. **Google is the only sign-in method.** Keep Google enabled under Configure → SSO connections (the same connection the web app uses). For production instances it needs your own Google OAuth client ID/secret.
1. Allowlist the OAuth redirect URL under Configure → Native applications → **Allowlist for mobile SSO redirect**: `peoplehub://sso-callback` (from `scheme` in `app.json`). For Expo Go also add the `exp://…/--/sso-callback` URL the dev server prints (it changes with your LAN IP).
2. Create an organization role with key `org:manager`. Admins use the built-in `org:admin`; everyone else maps to `EMPLOYEE`.
3. Members must belong to an organization — the app shows the org picker until one is active.

Role mapping lives in the web app: `org:admin` → `ADMIN`, `org:manager` → `MANAGER`, anything else → `EMPLOYEE`.

## Auth model

- `@clerk/expo` stores the session with `tokenCache`.
- Every request sends `Authorization: Bearer <session token>` via `src/hooks/use-api.ts`.
- The Next.js side resolves it through `clerkMiddleware()` + `auth()`; no extra server changes are required.
- Employee photos are served from an auth-protected path, so `src/components/avatar.tsx` passes the bearer header to `expo-image`.

## Layout

```
src/app/                 expo-router routes (file-based)
  _layout.tsx            Clerk + Paper providers, Stack.Protected auth gates
  sign-in.tsx            Continue with Google (Clerk OAuth via useSSO)
  sso-callback.tsx       OAuth redirect target (peoplehub://sso-callback)
  select-org.tsx         pick the active Clerk organization
  (app)/                 signed-in shell
    (tabs)/              Home, Attendance, Leave, People, More
    employee/[id]        profile, admin edit, photo upload
    employee/new         admin create
    org-chart            collapsible reporting tree
    structure            departments and designations (admin)
    organization         add an existing account (admin)
    office-locations     geofences (admin)
    holidays             year list, admin add/remove
    leave/apply          leave request form
    attendance/regularize  correction request form
src/components/          shared UI (Paper-based), avatar, punch card, pickers
src/hooks/               useApi, useAsync, useMe
src/lib/                 api client, date helpers, types
src/theme.ts             design tokens + Paper MD3 themes
```

## Checks

```bash
npx tsc --noEmit
npx eslint .
```

## Notes

- Expo Go works: no custom native modules beyond Expo's bundled ones.
- Punch requests send coordinates when location permission is granted; with no location the body is omitted, which the API records as a remote punch needing approval.
- Dates are `YYYY-MM-DD` in `Asia/Kolkata`; punch/approval timestamps are ISO instants rendered locally.
- API errors are `{ error: { code, message, details? } }` and surface through `errorMessage()`.
