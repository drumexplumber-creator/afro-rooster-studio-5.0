# Afro Rooster Studio 5.0 — Android release

The Android project is generated on GitHub Actions from the existing web app. This keeps the GitHub Pages source and Supabase backend unchanged and avoids requiring a Mac or a checked-in Android Studio project.

## Locked release identity

- App label: Afro Rooster Studio 5.0
- Application ID: `com.afrorooster.studio`
- Version name: `1.0.0`
- Version code: `1`

## One-time signing setup

Create a private release keystore and store it securely. Never commit the keystore or passwords to this repository. In GitHub, open **Settings → Secrets and variables → Actions** and add:

- `KEYSTORE_BASE64`: base64-encoded keystore file
- `KEYSTORE_PASSWORD`: keystore password
- `KEY_ALIAS`: key alias
- `KEY_PASSWORD`: key password

Keep a separate secure backup of the original keystore and passwords. Android app updates must continue to use the same signing key.

## Build

Open **Actions → Android Production Release → Run workflow**. A successful run uploads a 30-day artifact containing the signed APK and AAB. A tag beginning with `v` also starts a release build.

The workflow intentionally stops if any signing secret is missing. It does not create or expose a temporary signing key.
