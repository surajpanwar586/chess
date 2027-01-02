# Chess Master mobile preview

Session 114 packages guest computer games, analysis, puzzles and learning with Capacitor 8. Online play and accounts open the website. Native sign-in, push notifications and purchases are outside this preview. The browser site keeps its existing navigation and service worker.

## Build from the repository root

Use Node 22.18 or later with the project's public Vite Supabase URL and publishable key configured. Never bundle a service key. On a clean checkout run the following.

```sh
npm ci
npm --prefix mobile ci
npm --prefix mobile run sync
node scripts/check-mobile.mjs --assets-only
```

Repeat sync after web changes. The generated web copies are ignored by Git. The optional full mobile check uses Playwright Chromium and WebKit. Run it with `node scripts/check-mobile.mjs` in an approved test environment. It serves the actual bundled files over loopback and blocks external page requests.

## Run on a phone

1. For Android, install Android Studio with SDK 36 and a compatible JDK. Run `npm --prefix mobile run android`. Open the app target, connect a test phone with USB debugging enabled, authorize the trusted computer and select Run. Disable debugging afterwards. For a debug APK run `gradlew.bat assembleDebug` from mobile/android on Windows. Find app-debug.apk in app/build/outputs/apk/debug.
2. For iPhone, sync on a Mac with Xcode and run `npm --prefix mobile run ios`. Select the App target, choose your signing team and a unique bundle identifier, select the connected iPhone and run. Enable Developer Mode if prompted.
3. Record the phone model, OS and build. Launch in airplane mode, choose Beginner, play White and move e2 to e4. Verify a reply, Undo, board visibility, sound, background and resume. Test analysis, puzzles, Learn, rotation and safe areas. Reconnect and verify external navigation and return. Check Android Back and iPhone navigation. Record results in testing.md before marking device testing complete.

## Store checklist

- Confirm ownership and availability of the provisional identifier dev.workers.surajpanwar586.chess before signing. Keep signing keys and profiles outside Git. Review licences for Stockfish, chess assets and bundled content, including source distribution obligations.
- [Google Play registration](https://support.google.com/googleplay/android-developer/answer/6112435?hl=en) costs US$25 once. Verify identity and device as required. Personal accounts created after 13 November 2023 need [closed testing](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en) with at least 12 testers continuously opted in for 14 days before applying for production access. Check current target SDK requirements, generate a signed Android App Bundle and complete the [Data safety form](https://support.google.com/googleplay/android-developer/answer/10787469?hl=en).
- [Apple Developer Program](https://developer.apple.com/programs/whats-included/) costs US$99 per membership year or local equivalent. Verify current SDK requirements, archive in Xcode and test via TestFlight before submission. [App Review](https://developer.apple.com/app-store/review/guidelines/) requires meaningful app functionality beyond a website wrapper. Demonstrate offline gameplay and saved progress to reviewers.
- Prepare phone screenshots, age ratings, support and privacy links and accurate disclosures for all SDKs. Verify account deletion if adding registration. Keep the web payment demo out of native builds. Review [Play payments](https://support.google.com/googleplay/android-developer/answer/9858738?hl=en) and Apple section 3.1 before offering digital upgrades or linking to checkout. Use store billing unless an applicable exception permits another method.
