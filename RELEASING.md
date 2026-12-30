# Releasing the Android app

Pushing the `release` tag builds the app on EAS and publishes it (`.github/workflows/release-eas.yml`). The signed APK
goes out as a Release on the web repo `bugholic/bugs-peoplehub` (tag `android-vX.Y.Z`), because that is where
the web app and installed apps look for updates.

Stable download link (the web app's `NEXT_PUBLIC_ANDROID_APK_URL`):

    https://github.com/bugholic/bugs-peoplehub/releases/latest/download/peoplehub.apk

## Cutting a release

Commit and push your branch, then:

    git tag -f release
    git push -f origin release

`-f` is needed because the same tag is moved for every release. The workflow:

1. Raises the version: last published + 0.0.1 (1.0.99 becomes 1.1.0). For a minor or major release, set a higher
   `version` in `app.json` yourself first; it is then used as it is.
2. Builds the `production` profile on EAS and waits for it.
3. Checks the APK's signing certificate and version, and writes `version.json`.
4. Publishes the release. Installed apps are offered it within about 5 minutes.
5. Commits the new `version` in `app.json` to the branch the tag is on (`main` if it contains the tagged commit). Run
   `git pull` afterwards.

If a run fails before step 4, nothing was published or committed: fix it and push the tag again, and the same version is used.
It needs the secrets `EXPO_TOKEN` and `RELEASES_TOKEN` (see "One-time setup").

## Over-the-air updates

A JavaScript-only change can reach installed apps without a new APK. Commit and push, then:

    git tag -f ota
    git push -f origin ota

`.github/workflows/ota-update.yml` checks that the released APK can run the code, exports the bundle and publishes it to
the `production` channel on EAS Update. Phones download it in the background the next time the app starts, and run it the
time after that. More → About shows `v1.0.13 · update 1a2b3c4d` once an update is running.

| Change | Tag |
|---|---|
| Screens, logic, styles, text, images used from `src` | `ota` |
| Native packages, Expo SDK, permissions, `app.json`, `plugins/`, `modules/`, the app icon, `scripts` in `package.json` | `release` |

If the workflow stops with "Native code or config changed", push the `release` tag instead: the list above changes the
fingerprint (`runtimeVersion`), and phones ignore an update whose fingerprint isn't their APK's.

- **Only APKs built after 2026-12-30 take updates.** 1.0.12 and older don't contain `expo-updates`.
- **Publish with the tag, never with `eas update` on a Windows checkout.** CRLF line endings change the fingerprint, so the
  update matches no phone. And with `--environment`, `eas update` ignores `.env`, so the app would lose its API URL.
- **Deploy the web app first** when the update needs new API routes, as for a release.
- **Undo:** `npx eas-cli@latest update:rollback`. The older code then opens the newer code's local database, so never
  ship a `SCHEMA_VERSION` change (`src/lib/local-db.ts`) that the previous version can't read.
- An update that crashes on start is dropped by the phone, which goes back to the last working code.

It needs the secret `EXPO_TOKEN` (see "One-time setup").

## Building on GitHub instead of EAS

`release-android.yml` builds with Gradle on the GitHub runner (arm64 only) when a `vX.Y.Z` tag is pushed. Use it if EAS
is unavailable or its quota is used up. It needs the signing secrets below, and doesn't update `app.json`.

    git tag v1.0.1
    git push origin v1.0.1

The version comes from the tag: `versionName` = `1.0.1`, `versionCode` = `10001`
(`major*10000 + minor*100 + patch`, computed in `app.config.js`). Minor and patch go up to 99.
A version must be higher than the last one, or phones refuse the update.
Running `npx eas-cli@latest build -p android --profile production` by hand does not publish the release or `version.json`, so installed apps are not offered it.

To rebuild without a tag: Actions → "Release Android APK" → Run workflow, enter the version.

Deploy the web app first when a release depends on new API routes. The first Better Auth release does: it needs
`expo()`, the `peoplehub://` trusted origin and `POST /api/me/organizations` on the server.

## Signing

`plugins/with-release-signing.js` adds a release signing config to `android/app/build.gradle` on every
`expo prebuild` (android/ is generated and gitignored). Keystore and passwords are read at build time:

| Where | How |
|---|---|
| EAS (`release-eas.yml`) | the same key, stored in the EAS production credentials; the workflow rejects an APK with any other certificate |
| CI (`release-android.yml`) | repo secrets `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`; `REQUIRE_RELEASE_SIGNING=1` fails the build without them, and the workflow rejects a debug-signed APK |
| Local (`npm run build:apk`) | `~/.peoplehub-signing/signing.properties` is loaded automatically; without it the APK is debug-signed (warning printed) |

The upload key lives in `C:\Users\ayush\.peoplehub-signing\` (outside the repo). **Back it up.** If it is
lost, new APKs can't be installed over existing ones; every user would have to uninstall first.

Certificate SHA-256: `DA:5A:4C:87:68:16:42:A8:39:99:78:E6:A5:2C:1C:AC:39:15:86:D7:EF:3D:DB:77:D6:6E:D7:82:C5:D9:32:74`

## In-app updates

Both workflows also publish `version.json` (version, tag URL of the APK, SHA-256, size, `runtimeVersion`). The web app serves it at `GET /api/mobile/version`, cached for 5 minutes, and installed apps (1.0.7 and later) offer the update. Nothing else to do per release.

What people see the first time: Android asks them to allow installs from PeopleHub, then they tap Update again (the download is kept). Google Play Protect may offer to scan an app it doesn't know; "More details" → "Install without scanning" also continues.

To force old versions to update, set `MOBILE_MIN_VERSION` (e.g. `1.0.7`) on the web app in Vercel and redeploy. It never blocks more than the published version can fix.

## Push notifications

One-time Firebase setup, done 2026-12-28 for project `peoplehub-68686` (first build with it: 1.0.9). The service account key is kept in `C:\Users\ayush\.peoplehub-signing\`. Steps, if it has to be redone:

1. [Firebase console](https://console.firebase.google.com): create a project, add an Android app with package `com.peoplehub.mobile`, download `google-services.json` into this folder and commit it (it holds no secret).
2. Firebase → Project settings → Service accounts → Generate new private key. **This one is secret; don't commit it.**
3. `npx eas-cli@latest credentials` → Android → production → Google Service Account → FCM V1 → upload that key.
4. Release a new version.

If "enhanced push security" is turned on for the Expo project, set `EXPO_ACCESS_TOKEN` on the web app.

## One-time setup

1. `gh auth login`
2. Signing secrets, only for `release-android.yml` (from this repo's folder, Git Bash):

       d=~/.peoplehub-signing
       . <(grep -v '^#' $d/signing.properties | sed 's/^/export /')
       gh secret set ANDROID_KEYSTORE_BASE64 < $d/peoplehub-upload.jks.base64
       gh secret set ANDROID_KEYSTORE_PASSWORD --body "$ANDROID_KEYSTORE_PASSWORD"
       gh secret set ANDROID_KEY_ALIAS --body "$ANDROID_KEY_ALIAS"
       gh secret set ANDROID_KEY_PASSWORD --body "$ANDROID_KEY_PASSWORD"

3. App config baked into the bundle, only for `release-android.yml` (EAS reads the committed `.env`):

       gh secret set EXPO_PUBLIC_API_URL --body "https://bugs-peoplehub.vercel.app"

4. `RELEASES_TOKEN`: a fine-grained personal access token (GitHub → Settings → Developer settings),
   repository access **only** `bugholic/bugs-peoplehub`, permission **Contents: Read and write**.

       gh secret set RELEASES_TOKEN

5. `EXPO_TOKEN`, for `release-eas.yml`: create an access token at
   https://expo.dev/settings/access-tokens with an account that can build `peoplehub`.

       gh secret set EXPO_TOKEN

6. Web app: set `NEXT_PUBLIC_ANDROID_APK_URL` to the stable link above in Vercel and redeploy.

## Moving off the debug-signed 1.0.0

The first APK (1.0.0) was signed with the shared debug key. Android won't update an app across
signing keys, so anyone with 1.0.0 installed must uninstall it once before installing 1.0.1 or later.
