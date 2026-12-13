# Releasing the Android app

Releases are built by GitHub Actions (`.github/workflows/release-android.yml`) when a `vX.Y.Z` tag is
pushed to this repo. The signed APK is published as a Release on the **public** web repo
`bugholic/bugs-peoplehub` (tag `android-vX.Y.Z`), because release assets on this private repo need a
GitHub login to download.

Stable download link (the web app's `NEXT_PUBLIC_ANDROID_APK_URL`):

    https://github.com/bugholic/bugs-peoplehub/releases/latest/download/peopleshub.apk

## Cutting a release

    git tag v1.0.1
    git push origin v1.0.1

The version comes from the tag: `versionName` = `1.0.1`, `versionCode` = `10001`
(`major*10000 + minor*100 + patch`, computed in `app.config.js`). Minor and patch go up to 99.
A version must be higher than the last one, or phones refuse the update.
To rebuild without a tag: Actions → "Release Android APK" → Run workflow, enter the version.

## Signing

`plugins/with-release-signing.js` adds a release signing config to `android/app/build.gradle` on every
`expo prebuild` (android/ is generated and gitignored). Keystore and passwords are read at build time:

| Where | How |
|---|---|
| CI | repo secrets `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`; `REQUIRE_RELEASE_SIGNING=1` fails the build without them, and the workflow rejects a debug-signed APK |
| Local (`npm run build:apk`) | `~/.peoplehub-signing/signing.properties` is loaded automatically; without it the APK is debug-signed (warning printed) |

The upload key lives in `C:\Users\ayush\.peoplehub-signing\` (outside the repo). **Back it up.** If it is
lost, new APKs can't be installed over existing ones; every user would have to uninstall first.

Certificate SHA-256: `DA:5A:4C:87:68:16:42:A8:39:99:78:E6:A5:2C:1C:AC:39:15:86:D7:EF:3D:DB:77:D6:6E:D7:82:C5:D9:32:74`

## One-time setup

1. `gh auth login`
2. Signing secrets (from this repo's folder, Git Bash):

       d=~/.peoplehub-signing
       . <(grep -v '^#' $d/signing.properties | sed 's/^/export /')
       gh secret set ANDROID_KEYSTORE_BASE64 < $d/peoplehub-upload.jks.base64
       gh secret set ANDROID_KEYSTORE_PASSWORD --body "$ANDROID_KEYSTORE_PASSWORD"
       gh secret set ANDROID_KEY_ALIAS --body "$ANDROID_KEY_ALIAS"
       gh secret set ANDROID_KEY_PASSWORD --body "$ANDROID_KEY_PASSWORD"

3. App config baked into the bundle:

       gh secret set EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY --body "pk_live_..."
       gh secret set EXPO_PUBLIC_API_URL --body "https://bugs-peoplehub.vercel.app"
       gh secret set EXPO_PUBLIC_CLERK_PROXY_URL --body "https://bugs-peoplehub.vercel.app/__clerk"   # only with pk_live_ on *.vercel.app

4. `RELEASES_TOKEN`: a fine-grained personal access token (GitHub → Settings → Developer settings),
   repository access **only** `bugholic/bugs-peoplehub`, permission **Contents: Read and write**.

       gh secret set RELEASES_TOKEN

5. Web app: set `NEXT_PUBLIC_ANDROID_APK_URL` to the stable link above in Vercel and redeploy.

## Moving off the debug-signed 1.0.0

The first APK (1.0.0) was signed with the shared debug key. Android won't update an app across
signing keys, so anyone with 1.0.0 installed must uninstall it once before installing 1.0.1 or later.
