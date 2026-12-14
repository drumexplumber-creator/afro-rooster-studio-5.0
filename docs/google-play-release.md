# Google Play release preparation — Afro Rooster Studio 5.0

## Android identity
- App name: Afro Rooster Studio
- Permanent application ID: `com.afrorooster.studio`
- Version name: `5.0.0` (initial Android wrapper draft)
- Android wrapper: Capacitor 8
- Target / compile SDK: 36 (Android 16)
- Minimum SDK: 24 (Android 7.0)
- Storage model: local-first; projects, storyboards, characters and selected media use on-device storage.
- No cloud sync, Supabase dependency, Airtel checkout, ads SDK or analytics SDK is added by this wrapper.

## Build
The Android workflow prepares the static app files, generates the native Android project with Capacitor, validates the existing studio HTML and produces:
- a debug APK for device testing;
- a release AAB build output for inspection.

The generated release AAB is **not signed for Google Play**. Do not upload it to Play Console. A production upload requires a protected upload key and Play App Signing configuration. Never commit keystores, passwords, API keys or signing secrets.

## Important product limitation
The existing studio creates and stores production briefs, character libraries and storyboards. The storyboard page can preview timing and render a silent scene-card WebM animatic in supported browsers. The app does not currently generate finished AI video footage or finished animated episodes by itself. Store descriptions and screenshots must not claim that it does.

## Before internal testing
1. Run the Android build workflow and install the debug APK on real Android devices, including a smaller-screen phone.
2. Verify app launch, back navigation, file selection, character image persistence, project media persistence, storyboard preview, WebM rendering where supported, export/import backups and offline relaunch.
3. Verify backups survive app restarts and confirm uninstall/data-clear warning is clear.
4. Check external links, system share, clipboard and speech features on the target devices.
5. Check that the privacy policy accurately describes the final packaged app and all third-party SDK/network behaviour.
6. Obtain and configure a protected upload keystore; build and verify a signed AAB. Use Play App Signing in Play Console.
7. Set the final versionCode/versionName and create the Play Console app record.

## Store listing draft
**Short description:** Plan videos, build reusable characters and storyboards, and keep your creative projects on your device.

**Full description:**
Afro Rooster Studio is a mobile creative workspace for organising video ideas and preparing them for production.

- Create and save production briefs.
- Build reusable character profiles and keep visual notes together.
- Plan scenes, dialogue, narration, captions and timing in a storyboard.
- Preview storyboard pacing and create a silent scene-card animatic on supported devices.
- Export project, character and complete studio backups.
- Keep your creative workspace local-first, without requiring cloud synchronisation.

Afro Rooster Studio is a planning and pre-production tool. It does not automatically generate finished AI video footage. Keep exported backups safe; locally stored content can be lost if app data is cleared or the app is uninstalled.

## Play Console policy work still required
- Complete app access, ads, target audience, content rating and other App content declarations.
- Complete the Data safety form to match the actual final binary and all SDKs. The current wrapper includes no analytics or advertising SDK, but this must be rechecked against the release build.
- Add the public privacy policy URL: `https://drumexplumber-creator.github.io/afro-rooster-studio-5.0/privacy.html` (verify the published URL before submission).
- Prepare app icon, phone screenshots, feature graphic and any other listing assets.
- Confirm developer contact details and support response process.
- If this is a new personal Play developer account created after 13 November 2023, Google requires a closed test with at least 12 continuously opted-in testers for 14 days before applying for production access. Check the account's Play Console dashboard for the requirement that applies to it.
- Google review and publication must be completed in the owner's Play Console account.

## Not included / deliberately held back
- No payment checkout or Airtel Money integration.
- No cloud sync or changes to Supabase.
- No signing key or secrets in GitHub.
- No claim that this branch is already a Play-ready signed release.
