# Chess Website — Automated Testing

### Audit repairs - 2 January 2027

- The focused guest support, Beta and profile run passed 10/10. Chromium passed 316/316 in one 4.7-minute run with three workers. Playwright owns Vite on port 5297 and closed cleanly. Source lint, production build and a 286-asset Wrangler dry run passed.
- The 68 historical migrations produced 455 inventory entries. All matched hosted column types and nullability, routine signatures, policy names and Realtime memberships. Only the platform helper rls_auto_enable() was additional on the server.
- After the empty-installation fix, 69 migrations replayed. Five scheduling definitions were active. Database checks covered delayed start, increment, expiry, late moves, timeout draws and repeated cleanup. Auth, Storage, Realtime and scheduling were simulated in local PostgreSQL 17. No production database changes were made.

### Post-checkpoint fixes - 2 January 2027

- All 316 distinct Playwright cases passed across runs. The isolated run used a local placeholder backend. Two 320×568 layout checks failed and two remote profile tests could not reach Supabase. The run stalled during shutdown before the summary and was stopped. Its log contains 295 complete passes outside the 21 cases rerun below.
- A separate Vite server on 5297 ran the two small phone cases plus all profiles, undo and variants specs. All 21 passed. Chromium used the configured HTTPS proxy for the profile checks. A separate guest REST read returned 200 and a contradictory zero-row update returned 401 with PostgreSQL code 42501. A read-only database check confirmed guest access to public profiles without permission to update bios. No player data was changed.
- Board rendering now uses snapshots of position, repetition, move history and PGN. Avatar selection creates the preview URL and releases it on replacement or unmount. Small screens keep the first rank above bottom navigation while preserving 44px controls. Application source lint passed with zero warnings and the production build passed.
- The live /play/clock route returned HTTP 200 and Chess Clock | Chess Master for the published checkpoint. Subsequent fixes are local. The linked Android and iOS web assets matched the refreshed mobile build. Playwright Chromium at 360px and WebKit at 390px passed game and clock checks with external requests blocked. These browser tests do not establish native device compatibility.
- Android Studio and the SDK were not installed. A native device run and an actual Razorpay test-provider transaction remain unverified. The payment simulator is separate from the external provider.

### Session 115 checkpoint - 2 January 2027

- scripts/check-clock.mjs passed in Chromium with external page requests blocked. Checked Play navigation, both turns, 3+2 increments, inactive button, pause and resume, late tap, flag and reset. Layout fit 320x640, 640x320 and 1440x900.
- Web production build and Wrangler dry run passed with 285 assets. Source lint returned 33 existing warnings and no errors. The broader lint scan also reported warnings from public assets and generated Wrangler files. Mobile build and asset comparison passed with the clock included.
- Full regression remains incomplete. Automatic approval review previously rejected the suite over unexpected Visual Studio telemetry with an unknown payload. The rejected run was not repeated. Native device tests and the external payment sandbox remain outstanding.

### Session 114 focused checks - 2 January 2027

Mobile Vite build and Capacitor sync passed. The assets-only check matched every web build file against both native copies. Android assets passed a 360px Chromium touch test with external page requests blocked, eight opponents, e4, computer reply, Undo enabled, no horizontal overflow and no service worker. Automatic approval review blocked WebKit execution and the browser download due to unexpected Visual Studio telemetry. Android SDK and Xcode unavailable. Native compilation and real phone testing remain open. See MOBILE.md.

### Session 113 focused checks - 2 January 2027

scripts/check-membership.mjs passed, including a 320px browser test. Checked terms acceptance, decline, success, reload, bonus lesson, Home promotion, refund, expiry and separate sessions. Mocked Razorpay responses verified amount mismatch rejection, capture requirements, repeat verification and refund. Live keys were rejected. No provider sandbox credentials were available. No actual payment, third-party ad or production account change occurred. Targeted lint and whitespace checks passed.

### Session 112 focused checks - 1 January 2027

scripts/check-engine-match.mjs passed with two real Stockfish workers. A 320px rook ending finished with 1. Kf7 Kh7 2. Rh1#. Board position and page scroll remained stable during play. Analysis opened on the final position. A desktop standard game completed in 23 plies with White winning by checkmate after pause, flip and resume. Replaying all moves confirmed the result. Also checked stalemate, threefold repetition, insufficient material and the fifty-move rule. Targeted lint and whitespace checks passed.

### Session 111 focused checks - 1 January 2027

scripts/check-classroom.mjs passed using a desktop coach and a 320px student. Verified e2–e4 synchronization, coach reload, undo, ending a lesson, rejected student writes, invalid and stale moves, expiry and Meet link validation. No video call was placed. scripts/check-coaches.mjs passed in disposable PostgreSQL for approval, consent, guest reads, denied direct access and coach self-removal. Targeted lint and whitespace checks passed. Supabase readback confirmed RLS and zero live listings.

### Session 110 release follow-up

The user authorized pushing with the incomplete regression documented. GitHub main was verified at 97e4d71. Production served the Events and Streamers title and the queen WebM lesson.

### Session 110 checkpoint - 1 January 2027

- scripts/check-events.mjs passed in disposable PostgreSQL. Verified active boards from three tournament types, exclusion of club and finished games, move updates, guest access, admin permissions, required confirmation, invalid video ID rejection and ending a listing.
- scripts/check-events-ui.mjs passed in Chromium at 320px. A simulated event updated from the starting position to e4 without manual refresh. Verified stream loading only on click, removal and return navigation. Third-party video requests were blocked for this test. No real stream playback was tested.
- Production build and Wrangler dry run passed with 275 assets. Lint returned 33 existing warnings and no errors. Supabase readback confirmed guest viewing, denied guest publishing and no active boards or listings.
- Full regression remains incomplete. Automatic review previously stopped it over unexpected Visual Studio telemetry with an unknown payload. No further attempts at that rejected action were made. The release is prepared locally pending a decision about pushing with incomplete regression.

### Session 109 focused checks - 1 January 2027

scripts/check-news.mjs passed on disposable PostgreSQL. Verified publishing, withdrawal, guest read access, rejected unauthorized writes, bans and the 10-game rating threshold. scripts/check-news-ui.mjs passed in Chromium using simulated data. Verified publishing at 320px, desktop guest reading, withdrawal, leaderboard navigation, mobile profile width and glossary filtering. Fixed a duplicate React key and a leaderboard width conflict. Targeted lint and whitespace checks passed. Supabase confirmed one eligible editor, three searchable profiles, public reads and denied guest writes. No live test news was published.

### Session 108 focused checks - 1 January 2027

scripts/check-video-lessons.mjs passed in Chromium. Verified Learn > Videos navigation, inline playback, 20-second duration, 10-second seeking and no horizontal overflow for the queen lesson at 320px and the rook and pawn lessons at 1280px. The pawn practice link selected the matching drill. The renderer checked each move with chess.js. Targeted lint and whitespace checks passed.

### Session 107 focused checks - 1 January 2027

The PostgreSQL portion of scripts/check-open-chat.mjs passed for dual opt-in, opt-out, filtered and invalid messages, cooldown, spectator restrictions, mute, block in both directions and rejecting reports on other players' copies. Targeted lint passed. Automatic review interrupted the browser portion and a separate report-delivery check due to unexpected Visual Studio telemetry. Mobile UI and successful moderator delivery still need verification. Live Supabase readback confirmed default-off consent, signed-in RPC access, denied direct inserts, block and report logic and an enabled moderation trigger. No real player messages or reports were created.

### Session 106 focused checks - 1 January 2027

scripts/check-vote.mjs passed. It covered one-use seats, host controls, invalid moves, private team votes, replacing a vote, a 2–1 decision at the exact deadline, stale ballots, ties, missed votes, expiry, checkmate and repetition. scripts/check-vote-ui.mjs passed with a 320px host and desktop guest, including private invitation, reload, taps and changing a vote. Targeted lint and whitespace checks passed. Automatic review stopped a separate local Cloudflare timer test due to unexpected Visual Studio telemetry. Actual background alarm delivery without polling remains unverified.

### Session 105 checkpoint - 1 January 2027

- scripts/check-club-events.mjs passed with disposable PostgreSQL and Chromium at 320px. It checked owner permissions, members-only access, public lobby isolation, creation through the club screen, cross-club pairing, a win and draw producing 3–1, mobile team standings and membership removal. Live Supabase readback confirmed membership checks, opposing teams, team scoring and guest restrictions. No live events were created.
- Production build and Wrangler dry run passed with 254 assets. Lint returned 33 existing warnings and no errors.
- Full Playwright regression incomplete. Automated review interrupted the run after 40 of 316 tests passed in the local-only configuration. The combined script rerun also stopped after the club event check during blog testing. Review flagged unexpected Visual Studio telemetry with an unknown payload. Individual Session 101–104 results are recorded below. Live SQL confirmed guests can read profile IDs and cannot update bios. The direct REST check was blocked by network restrictions.

### Session 104 focused checks - 1 January 2027

scripts/check-daily-tournament.mjs passed on disposable PostgreSQL and 320px Chromium with simulated accounts. Verified restricted access, join and leave, duplicate entry prevention, 12 unique group games with daily deadlines, waiting for the final result, later entrants qualifying on points, six final games after repeated scheduled checks, player links, a drawn final, registration tiebreak and re-entry. The test ran the scheduled SQL directly. Targeted lint passed. Live Supabase readback confirmed three RLS-enabled tables, RPC access and an active one-minute schedule. No live tournament was created.

### Session 103 focused checks - 1 January 2027

scripts/check-flair.mjs passed with disposable PostgreSQL and Chromium at 320px. Checks covered ownership, preset validation, existing phrases, cooldown, spectators, blocking, saving and clearing flair, reload, chat names, emote delivery, mobile fit and mute filtering after unmute. Supabase readback confirmed the chat and message allowlists, flair visibility and signed-in-only RPC access. Targeted lint passed with one existing ProfilePage effect warning.

### Session 102 focused checks - 1 January 2027

scripts/check-achievements.mjs passed against disposable PostgreSQL and Chromium. It covered wins as both colors, excluded draws and unfinished games, deduplicated daily and training puzzles, tested gaps and best streaks, checked all nine thresholds, and verified repeat calls preserve award dates. Guest privacy, foreground visits, Profile navigation, 320px layout and reload passed. Targeted lint passed. Supabase readback verified RLS and RPC permissions without awarding badges to real players.

### Session 101 focused checks - 1 January 2027

scripts/check-blogs.mjs passed with disposable PostgreSQL and Chromium. A 320px author previewed and revised a post with PGN and FEN diagrams, published it, then removed it after a desktop guest reloaded it and opened a diagram in Analysis. Tests covered malformed input, access limits, bans, moderator removal and publishing limits. Targeted lint passed. Production Supabase confirmed RLS and read/write grants. No sample articles were published on the live site.

### Session 100 release checks - 1 January 2027

- After push, GitHub main matched 7c486ed and Cloudflare reported a successful production build. A separate live REST check with the public key returned HTTP 200 and an array for the guest profile read. A guest PATCH with mutually exclusive ID filters returned HTTP 401 and code 42501. No real profile was changed. These independent checks resolve the permission question without changing the Playwright counts below.
- Local Wrangler served Duck Chess, Fog of War, Four-player Chess, Bughouse and Custom game. After waiting for the custom editor to finish loading, two browser contexts shared an invitation and synchronized the first move.

- Full Playwright regression for Sessions 96–100 ran 316 cases in 6.5 minutes. 314 passed. Two guest REST cases in profiles.spec.js failed on the isolated server with no REST backend. Chromium denied network access to the configured endpoint. Separate SQL checks as anon read a profile ID and returned 42501 for a zero-row bio update. The HTTP responses remain unverified.
- scripts/check-forums.mjs passed on disposable PostgreSQL and Chromium at 320px. Checks include moderator-only actions, guest permissions, bans, reports, dismissal, removal and hidden replies. Supabase readback confirmed RLS, member write access through the RPC, no guest write access and no direct member access to reports. No live posts were created.
- Weekly leagues, daily vacation, study collections, Puzzle Battle, PWA and all 960 Chess960 starts with 3,840 castling checks passed. Production build and Wrangler dry run passed. Oxlint on the application, server, scripts, tests and variant JS returned 33 warnings and no errors.

### Session 99 focused checks - 1 January 2027

All 32 tests passed in custom.spec.js, capture.spec.js, variants.spec.js and position-practice.spec.js. Coverage includes eight rule sets, invalid and finished setups, transfer from the Analysis editor, 320px mobile layout, a Black-first win and reload, and Crazyhouse mate by drop. Local Wrangler verified invitation redemption, rejection of reuse and wrong-side moves, and the same result for both seats. Targeted lint passed. No production deployment this session.

### Session 98 focused checks - 1 January 2027

All 19 cases in teams.spec.js, capture.spec.js and variants.spec.js passed. Four isolated Chromium sessions completed a king capture in Four-player Chess and a Bughouse pawn transfer, drop and checkmate. Both games rejected premature, illegal, stale and out-of-turn moves. The host used a 360px viewport.

Local Wrangler also finished both games via the Worker API, rejected reused invitations and returned the same result to all four seats. These were automated players, without production traffic. No full regression or push this session.

### Session 97 focused checks - 1 January 2027

All 15 tests in capture.spec.js and variants.spec.js passed. Coverage includes king captures, duck blocking and placement after a phone refresh, rejected stale moves and reused invitations, and two isolated browser sessions inspecting Fog visibility. Wrangler dry-run passed. Local Wrangler verified room creation, joining, invitation reuse rejection, a move and the filtered response from the second seat. No production deployment or full regression this session.

### Session 96 focused checks - 1 January 2027

All 12 tests in variants.spec.js and phone.spec.js passed in Chromium with an isolated local server. Six winning positions were checked directly in the engine. The browser tests covered No Castling and checkmate, a King of the Hill win at 320 x 568 without board movement, flip, undo, Crazyhouse drops and the existing phone flows.

The live Session 95 site showed Daily Chess and Simul guest prompts, Bronze standings and an enabled Start odds game button after selecting Queen d8. The terminal still returned ENOTFOUND for Supabase, so the two guest REST assertions below remain open.

### Session 95 release checks · 1 January 2027

- The full three-worker Chromium run passed 280 of 284 tests in 6 minutes. Two failures exposed the new Play menu covering the last rank on a 320 × 568 phone. After returning the four options to one row, both failed tests and six related mobile cases passed on focused reruns. Combined coverage was 282 of 284. This includes the new analysis, board settings, odds and three-board simul scenarios.
- The two guest profile REST cases in tests/profiles.spec.js still need a reachable test endpoint. The isolated server has no REST backend. The configured endpoint returned ENOTFOUND from the shell. The isolated profile SQL passed and a read-only Supabase check verified anonymous SELECT, a public read policy and no anonymous bio UPDATE grant. HTTP status and error codes remain unverified.
- scripts/check-vacation.mjs passed against disposable PostgreSQL with the original clock trigger and timeout worker. Tests cover account isolation, expiry, booking limits, annual reset, current and future turns, invitations, unchanged live clocks, cancellation, confirmation and reload at 360px. No real vacation days were booked.
- scripts/check-leagues.mjs passed two simulated weekly resets, promotion, relegation, ties, guest visibility and mobile display. The private league and vacation tables have RLS enabled with no direct client policies by design. Production checks verified function grants, the active vacation trigger, weekly schedule and daily timeout job.
- The study collection and Puzzle Battle checks passed. Chess960 passed 960 starts and 3,840 castling checks. PWA checks passed for 18 routes, installation, offline fallback and reconnect. Production build and whitespace checks passed. Oxlint exited successfully with 155 warnings.
- Live multiplayer and vacation bookings with real accounts were not part of these tests. The simul test used four isolated browser sessions with simulated Supabase events.

### Session 90 release checks · 1 January 2027

- All four focused tablebase tests passed with controlled Lichess responses. They cover a queen win, legal checkmate, cached results, seven pieces, side to move, invalid suggestions, castling rights, network errors, rate limiting and stale responses.
- To check the public service, open Analysis, paste `7k/8/5K2/6Q1/8/8/8/8 w - - 0 1` into PGN or FEN, choose Load and then Check tablebase. White wins. Qg7 is mate.
- Full Chromium suite with three workers and an isolated Supabase URL passed 268 of 270 in 4.1 minutes. The two guest profile HTTP checks failed because no REST service was running there. The configured endpoint also failed DNS resolution from the test shell. These HTTP checks remain open.
- A read-only Supabase permissions query confirmed anonymous SELECT, a public read policy and no anonymous UPDATE privilege on bio. The isolated PostgreSQL profile SQL passed.
- Chess960 passed 960 starts and 3,840 castling checks. The PWA checks passed for 17 public routes, installability, offline fallback and reconnect. Collection permissions, sharing, replay, puzzles and revocation passed with isolated PostgreSQL and two browsers.
- Puzzle Battle timed out clicking d2 during the concurrent run. An unchanged standalone rerun passed including private seats, shared clock, mobile, reconnect, three mistakes and timeout.
- Production build and git diff whitespace checks passed. Oxlint exited successfully with 155 warnings.

### Session 85 release checks · 31 December 2026

- Full Chromium suite with three workers and an isolated Supabase URL. 250 of 252 tests passed in 3.8 minutes, including all 17 tests for the puzzle review, trainers, position practice and coach.
- The two guest REST checks in tests/profiles.spec.js need a reachable Supabase endpoint. The isolated browser run has no REST service. A separate read-only request using the configured project endpoint failed DNS resolution (ENOTFOUND). The REST response and permission error code remain unverified.
- A separate disposable PostgreSQL 17 cluster passed scripts/verify-profile-save.sql with fictitious users. This verifies profile permissions at the database level. Rerun the HTTP checks against a reachable test project.
- scripts/check-puzzle-battle.mjs passed for two clients, shared clock, private seats, stale moves, reconnect, mobile layout, three mistakes and timeout. The puzzle library checks passed for ranges, themes, history, pagination and private retries.
- All 12 Solo chess positions were solvable. Vision and Solo chess passed score, account separation, reload, blocked storage and Hindi phone layout checks. All 3,865 opening positions passed position validation. The position practice checks covered both classic games, Black starting at move 19, Stockfish, restart, return to analysis, mobile editing and saved-game isolation.
- tests/coach.spec.js covers 18 opponents, playing styles, resuming a new opponent, queen loss, a legal checking escape, an even queen trade, mate in one, cancel, hint and explicit override.
- Production build passed. PWA checks passed for 17 routes, installation, icons, offline fallback and reconnect. Chess960 passed 960 unique layouts and 3,840 castling checks. Project lint reported 155 warnings and zero errors. Focused lint for the new coach, bots and picker passed.
- After publication, verify Cloudflare deployment, the live guest experience and two signed-in players in a battle. Keep the launch review items open until independently confirmed.

## Testing Framework

- Playwright
- Chromium browser
- Automated end-to-end testing
- Desktop and mobile emulation
- Touch interaction testing
- Regression testing
- Failure screenshots
- Failure videos
- Failure traces
- HTML test reports

## Testing Baseline

Established during Session 20.

Total tests: 81
Passed: 81
Failed: 0

## Test Coverage

| Test File | Tests |
|---|---:|
| smoke.spec.js | 3 |
| gameplay.spec.js | 6 |
| undo.spec.js | 6 |
| hint.spec.js | 10 |
| computer.spec.js | 8 |
| settings.spec.js | 8 |
| navigation.spec.js | 17 |
| mobile.spec.js | 13 |
| engine.spec.js | 10 |
| Total | 81 |

## Commands

Run all automated tests:

    npm run test:e2e

Run interactive testing:

    npm run test:ui

Open the HTML report:

    npm run test:report

Run a specific test file:

    npx playwright test tests/gameplay.spec.js

Create a production build:

    npm run build

## Mandatory Development Workflow

For every future development session:

1. Review the roadmap requirements.
2. Review existing source code.
3. Implement the new functionality.
4. Preserve existing working functionality.
5. Add automated tests for new functionality.
6. Run the new tests independently.
7. Run all existing regression tests.
8. Investigate and resolve failures.
9. Verify the production build.
10. Update project.md.
11. Update testing documentation.
12. Commit and push according to the roadmap.

## Testing Rules

- Never remove tests merely to obtain a passing result.
- Never ignore unexplained test failures.
- Inspect actual source code before writing selectors.
- Avoid unnecessary modifications to working code.
- Do not mark unexecuted tests as passed.
- Add regression tests when fixing bugs.
- Maintain cumulative test coverage.

## Manual Testing Requirements

Automated tests do not replace every manual check.

Manual checks may still be required for:

- Visual design quality
- Actual sound playback quality
- Physical Android and iPhone compatibility
- User experience
- Computer opponent strength
- Performance on low-end devices
- Features not covered by automated tests

## Completion Criteria

A development session is complete when:

- New functionality works.
- New automated tests pass.
- Existing regression tests pass.
- Production build succeeds.
- Required manual checks are complete.
- Project documentation is updated.
## Session 20 — Final Testing Report

Date: 14 December 2026

### Test Results

| Test File | Passed |
|---|---:|
| computer.spec.js | 8 |
| engine.spec.js | 10 |
| gameplay.spec.js | 16 |
| hint.spec.js | 10 |
| mobile.spec.js | 13 |
| navigation.spec.js | 17 |
| resign.spec.js | 16 |
| settings.spec.js | 8 |
| smoke.spec.js | 3 |
| undo.spec.js | 6 |
| Total | 107 |

- Passed: 107
- Failed: 0
- Success rate: 100%
- Execution time: 3.4 minutes
- Production build: Passed
- Build time: 772ms

### Testing Workflow

- Add relevant tests for new features.
- Extend existing test files where appropriate.
- Create separate test files for major features.
- Run targeted tests when debugging.
- Run full regression testing at the end of each session.
- Verify production build before completing a phase.

### Current Regression Baseline

107 automated tests passing.

Mobile tests use Chromium device emulation.
Physical-device and external PGN compatibility testing
remain separate checks.
## Session 21 — Supabase Integration Testing

Date: 14 December 2026

### Connection Tests
- Local authentication endpoint: Passed.
- Live authentication endpoint: Passed.
- Supabase client initialization: Passed.
- Environment file Git security: Passed.

### Regression Testing
- Total automated tests: 107
- Passed on initial run: 106
- Failed on initial run: 1
- Full suite duration: 3.6 minutes

### Intermittent Failure
Test: Captured pieces follow selected piece design
File: tests/settings.spec.js
Reason: Captured-piece element was not found.
Independent retest: Passed.
Retest execution time: 2.5 seconds.
Root cause: Not yet established.

### Final Cleanup Verification
- Temporary test file removed.
- Smoke tests: 3/3 passed.
- Smoke test duration: 7.2 seconds.
- Production build: Passed.
- Build duration: 449 ms.
- Modules transformed: 85
- JavaScript bundle: 613.29 kB
- Gzip JavaScript bundle: 180.34 kB
- CSS bundle: 19.48 kB

### Outstanding Items
- Monitor intermittent captured-piece test failure.
- Optimize JavaScript bundle through code splitting later.
- Test authentication and database permissions in
  subsequent sessions.
  ## Session 22 — Authentication Testing

Date: 15 December 2026

### Manual Testing

| Test | Result |
|---|---|
| Google sign-in | Passed |
| Profile picture and username | Passed |
| Session persistence after refresh | Passed |
| Supabase user registration | Passed |
| Logout and refresh | Passed |
| Mobile authentication layout | Passed |

### Automated Authentication Tests

File: tests/auth.spec.js

| Test | Result |
|---|---|
| Google sign-in button visibility | Passed |
| Guest access to Play page | Passed |
| Guest access to Computer mode | Passed |
| Mobile sign-in button visibility | Passed |
| Logged-out state persistence | Passed |

### Test Summary

- Previous tests: 107
- New tests: 5
- Total tests: 112
- Passed: 112
- Failed: 0
- Authentication test duration: 19.8 seconds
- Full regression duration: 6.2 minutes
- Pass rate: 100%

### Production Build

- Status: Passed
- Build duration: 721ms
- Modules transformed: 87
- JavaScript size: 614.97 kB
- JavaScript gzip size: 180.90 kB
- CSS size: 20.98 kB
- CSS gzip size: 4.88 kB

### Notes

- Existing chess functionality passed regression testing.
- Actual Google authentication was tested manually.
- Automated tests cover guest access and authentication UI.
- Bundle-size warning remains non-blocking.
- Production authentication verification is pending.
## Session 23 — User Profiles Database Testing

### Manual Database Testing

| Test | Expected Result | Status |
|---|---|---|
| Profiles table creation | Table exists | Passed |
| Existing user backfill | No missing profiles | Passed |
| Row Level Security | Enabled | Passed |
| Security policies | Correct policies | Passed |
| Table permissions | Restricted permissions | Passed |
| Column permissions | Only editable columns allowed | Passed |
| Guest update restriction | Permission denied | Passed |
| Own profile update | Update successful | Passed |
| Other profile update | Zero rows updated | Passed |
| System column protection | Permission denied | Passed |
| Automatic profile creation | Profile created | Passed |
| Automatic timestamp | Timestamp updated | Passed |

### Final Database Verification

- Total authentication users: 1
- Total profiles: 1
- Missing profiles: 0
- Profiles with bio: 0

No temporary test users or unwanted profile content remained.

### Manual Data API Testing

| Test | Status |
|---|---|
| Guest profile reading | Passed |
| Authenticated profile retrieval | Passed |
| Profile ownership verification | Passed |
| Authenticated profile update | Passed |
| Original bio preservation | Passed |
| Automatic timestamp update | Passed |

### Automated Testing

Test file: tests/profiles.spec.js

| Test | Result | Duration |
|---|---|---|
| Guest can read public profiles | Passed | 2.5s |
| Guest cannot update profiles | Passed | 1.3s |
| Guest remains unauthenticated | Passed | 912ms |

Targeted test results:

- Total tests: 3
- Passed: 3
- Failed: 0
- Execution time: 8.4 seconds
- Success rate: 100%

### Overall Automated Test Count

- Previous tests: 112
- New profile tests: 3
- Total automated tests: 115

### Testing Limitations

- Automated API tests require an internet connection.
- Google OAuth authentication is manually tested.
- Authenticated profile updates are manually tested.
- Other-user restrictions were tested using a simulated identity.
- SQL migration has not been tested on a fresh database.

### Final Verification

- Full regression testing: Pending
- Production build: Pending
- Production deployment: Pending

---

## Session 24 — Profile Page and Avatar Testing

Date: 15 December 2026
Status: Completed

### 1. Manual Profile Page Testing

- [x] Guest profile page loads correctly.
- [x] Google sign-in button works.
- [x] Authenticated profile loads correctly.
- [x] Profile editing works.
- [x] Profile changes are saved successfully.
- [x] Saved profile information persists after refresh.
- [x] Cancel editing works.
- [x] Profile validation works.
- [x] Loading, success and error messages work.
- [x] Automatic profile creation for a new Google user.

### 2. Manual Avatar Testing

- [x] Default Google profile picture appears.
- [x] Custom image selection works.
- [x] Avatar preview works.
- [x] Cancel avatar preview works.
- [x] Save Photo button works.
- [x] Uploaded avatar persists after refresh.
- [x] Avatar replacement works.
- [x] Previous avatar is removed after replacement.
- [x] Unsupported file formats are rejected.
- [x] Images larger than 2 MB are rejected.

### 3. Responsive Layout Testing

Screen widths tested:

- [x] 320px
- [x] 375px
- [x] 430px
- [x] 768px
- [x] 1366px
- [x] 1920px

Issue identified:

- Mobile Credits & Licences link overlapped page content.

Resolution:

- Moved the mobile credits link into a dedicated footer.
- Verified that the overlap was resolved.

### 4. Database Validation Testing

- [x] Username format constraint verified.
- [x] Invalid username rejected.
- [x] Display name exceeding 50 characters rejected.
- [x] Country exceeding 60 characters rejected.
- [x] Biography exceeding 500 characters rejected.
- [x] All four database constraints validated.

### 5. Avatar Storage Security Testing

| Test | Result |
|---|---|
| Storage bucket configuration | Passed |
| Storage policy definitions | Passed |
| Owner avatar upload | Passed |
| Owner avatar replacement | Passed |
| Previous avatar deletion | Passed |
| Guest upload restriction | Passed |
| Cross-user upload restriction | Passed |
| Cross-user update restriction | Passed |
| Cross-user deletion restriction | Passed |

Security checks passed: 9/9
Success rate: 100%

Two real Google accounts were used for cross-user testing.

Unauthorized update returned a row-level security error.

Unauthorized deletion returned an empty array.

Final database verification confirmed that both avatar
records remained present with unchanged timestamps.

### 6. Automated Test File

tests/profile-page.spec.js

| Test category | Total | Passed | Failed |
|---|---:|---:|---:|
| Profile page | 8 | 8 | 0 |
| Profile validation | 12 | 12 | 0 |
| Avatar validation | 10 | 10 | 0 |
| Avatar path validation | 6 | 6 | 0 |
| Total | 36 | 36 | 0 |

Targeted test command:

    npx playwright test tests/profile-page.spec.js

Result: 36 passed
Duration: 1.2 minutes

### 7. Full Regression Testing

Command:

    npm run test:e2e

Initial result:

- Total tests: 151
- Passed: 149
- Failed: 2
- Duration: 4.8 minutes

Failed tests:

1. All seven mobile navigation links work.
2. Sidebar opens Profile page.

Root cause:

Both existing tests expected the old page heading
"Your Profile" instead of the new heading "Profile".

Corrected files:

- tests/mobile.spec.js
- tests/navigation.spec.js

Only outdated heading expectations were changed.
No application source code changes were required.

Targeted regression rerun:

    npx playwright test --last-failed

Result: 2 passed
Duration: 6.9 seconds

### 8. Final Automated Test Coverage

| Feature | Passed |
|---|---:|
| Computer gameplay | 8/8 |
| Chess engine | 10/10 |
| Gameplay | 16/16 |
| Hints | 10/10 |
| Mobile responsiveness | 13/13 |
| Navigation | 17/17 |
| Resignation | 16/16 |
| Settings | 8/8 |
| Smoke tests | 3/3 |
| Undo functionality | 6/6 |
| Authentication | 5/5 |
| Profiles database | 3/3 |
| Profile page and avatar | 36/36 |
| Total | 151/151 |

Combined verified coverage: 100%
Remaining known failures: 0

Note: All tests passed across the initial regression run
and targeted correction run, not in one clean execution.

### 9. Production Build Verification

Command:

    npm run build

| Metric | Result |
|---|---|
| Build status | Passed |
| Vite version | 8.4.2 |
| Modules transformed | 91 |
| Build duration | 777 ms |
| JavaScript size | 625.87 kB |
| JavaScript gzip size | 183.70 kB |
| CSS size | 26.25 kB |
| CSS gzip size | 5.76 kB |
| Build errors | 0 |
| Build warnings | 1 |

Warning:

JavaScript chunk size exceeds 500 kB.

Resolution:

Deferred to a future performance optimization session.

### 10. Testing Limitations

- Real Google OAuth was tested manually.
- Authenticated avatar operations were tested manually.
- Automated avatar validation checks file metadata,
  not actual image contents.
- Concurrent avatar updates require further testing.
- Fresh database migration execution remains untested.
- Production deployment verification remains pending.

### 11. Final Testing Status

- [x] Manual functionality testing.
- [x] Responsive layout testing.
- [x] Database validation testing.
- [x] Avatar security testing.
- [x] Targeted automated testing.
- [x] Regression testing.
- [x] Failed test corrections.
- [x] Production build verification.
- [ ] Production deployment verification.

Session 24 local testing: Completed.

---

---

## Session 25 — Saved User Settings Testing

Date: 15 December 2026
Status: Local testing completed.
Production and physical-device verification pending.

### 1. New Automated Tests

| Test file | Passed | Failed |
|---|---:|---:|
| settings-utility.spec.js | 12 | 0 |
| account-settings-utility.spec.js | 14 | 0 |
| settings-context.spec.js | 10 | 0 |
| guest-settings.spec.js | 3 | 0 |
| account-settings-integration.spec.js | 8 | 0 |
| Total | 47 | 0 |

### 2. Settings Utility Coverage

- Default preferences.
- All six board themes.
- All six piece designs.
- Invalid theme rejection.
- Boolean preference validation.
- Guest preference loading and saving.
- Missing browser storage values.
- Browser storage read and write failures.
- Board orientation preservation.

Result: 12/12 passed.

### 3. Account Settings Utility Coverage

- Database and application format conversion.
- Partial preference updates.
- Invalid update rejection.
- Missing user ID rejection.
- Existing account settings loading.
- New account initialization.
- Existing settings preservation.
- Concurrent initialization handling.
- Database loading and saving errors.
- Account initialization error handling.

Result: 14/14 passed.

### 4. Settings Context Coverage

- Guest preference persistence.
- New account initialization.
- Account isolation.
- Guest preference restoration.
- Authentication token refresh.
- Sequential rapid preference updates.
- Account loading failure recovery.
- Account saving failure recovery.
- Outdated account loading response protection.
- Outdated saving response protection after logout.
- Guest storage failure recovery.

Result: 10/10 passed.

### 5. Guest Settings Integration

| Test | Result |
|---|---|
| Guest settings saved without account requests | Passed |
| Sound and legal move dots survive refresh | Passed |
| Reset preferences preserves gameplay and orientation | Passed |

Result: 3/3 passed.

### 6. Account Settings Integration

| Test | Result |
|---|---|
| Load saved account preferences | Passed |
| Save without modifying guest preferences | Passed |
| Atomic reset and account isolation | Passed |
| Loading protection and retry | Passed |
| Saving feedback and retry | Passed |
| Guest storage recovery | Passed |
| Guest preferences across game modes | Passed |
| Account preferences without restarting active gameplay | Passed |

Result: 8/8 passed.

Authenticated integration tests use a simulated
Supabase client. Real database security and
authentication require separate verification.

### 7. Database Inspection and Verification

- Table structure verified.
- Database constraints verified.
- Row Level Security enabled.
- Security policies verified.
- Table permissions verified.
- Automatic timestamp trigger verified.
- Registered account records inspected.
- No orphan settings records.
- Real account preferences saved successfully.
- Independent account preferences confirmed.

Total database inspection and verification checks: 11.

Result: 11/11 passed.

### 8. Real Database RLS Security Tests

| Security test | Result |
|---|---|
| Read own settings | Passed |
| Block cross-account insertion | Passed |
| Initialize own settings | Passed |
| Read newly initialized settings | Passed |
| Block cross-account reading | Passed |
| Block cross-account updates | Passed |
| Update own settings | Passed |
| Block direct settings deletion | Passed |
| Block anonymous access | Passed |

Result: 9/9 passed.

Tests executed against the real Supabase database
using simulated authenticated identities.

All temporary database changes were rolled back.

### 9. Real Account Settings Verification

| Preference | Account A | Account B |
|---|---|---|
| Board theme | gold | midnight |
| Piece theme | merida | fantasy |
| Sound enabled | false | true |
| Legal move dots | false | true |

Both account records were confirmed in Supabase.

- Registered accounts: 2.
- User profiles: 2.
- Settings records: 2.
- Independent account preferences verified.
- Remaining manual browser persistence and account
  switching checks require final confirmation.
- Physical phone synchronization remains pending.

### 10. Full Regression Testing

Command:

    npm run test:e2e

| Test file | Passed |
|---|---:|
| account-settings-integration.spec.js | 8 |
| account-settings-utility.spec.js | 14 |
| auth.spec.js | 5 |
| computer.spec.js | 8 |
| engine.spec.js | 10 |
| gameplay.spec.js | 16 |
| guest-settings.spec.js | 3 |
| hint.spec.js | 10 |
| mobile.spec.js | 13 |
| navigation.spec.js | 17 |
| profile-page.spec.js | 36 |
| profiles.spec.js | 3 |
| resign.spec.js | 16 |
| settings-context.spec.js | 10 |
| settings-utility.spec.js | 12 |
| settings.spec.js | 8 |
| smoke.spec.js | 3 |
| undo.spec.js | 6 |
| Total | 198 |

- Previous automated tests: 151.
- New automated tests: 47.
- Total test files: 18.
- Total automated tests: 198.
- Passed: 198.
- Failed: 0.
- Pass rate: 100%.
- Execution duration: 5 minutes.

All 198 tests passed in a single full regression run.

### 11. Final Targeted Retesting

A Fast Refresh lint warning was identified in:

    tests/fixtures/settings-context.jsx

Correction:

Exported the SettingsProbe test component.

Targeted test command:

    npm run test:e2e -- tests/settings-context.spec.js

- Passed: 10/10.
- Failed: 0.
- Duration: 8.1 seconds.
- Final fixture lint warnings: 0.
- Final fixture lint errors: 0.

Repeated tests are not counted as additional
distinct test cases.

### 12. Production Build Verification

Command:

    npm run build

| Metric | Result |
|---|---|
| Build status | Passed |
| Vite version | 8.4.2 |
| Modules transformed | 95 |
| Build duration | 707 ms |
| JavaScript size | 633.41 kB |
| JavaScript gzip size | 185.98 kB |
| CSS size | 26.25 kB |
| CSS gzip size | 5.76 kB |
| Build errors | 0 |
| Build warnings | 1 |

Warning:

JavaScript chunk size exceeds 500 kB.

Resolution:

Deferred to a future performance optimization session.

### 13. Code Quality Verification

- Full project lint before fixture correction:
  156 warnings and 0 errors.
- New test fixture lint warning corrected.
- Final targeted fixture lint: 0 warnings and 0 errors.
- ChessBoard warnings unchanged from its earlier baseline.
- Existing ChessBoard warnings: 30.
- Complete project-wide warning baseline not established.
- Final full-project warning count not yet measured.
- Git whitespace verification passed.
- Git LF/CRLF notices are non-blocking.

### 14. Refresh Behaviour Investigation

Reported behaviour:

An unfinished chess game resets to the starting
position after a complete browser refresh.

Investigation:

- Previous committed source code inspected.
- Current source code inspected.
- Previous and current browser storage usage inspected.
- Git commit messages inspected.
- Original roadmap reviewed.
- Previous project and testing documentation reviewed.

Findings:

- Board preferences are persistent.
- Authentication information is persistent.
- Unfinished chess games are not automatically saved.
- No evidence of previously implemented automatic
  game restoration was found.
- The problem is not established as a Session 25 regression.
- Existing automated tests do not verify unfinished
  game restoration after refresh.

Proposed resolution:

Session 26A — Save and Resume Unfinished Games.

Future dedicated tests must cover:

- Local game restoration after refresh.
- Computer game restoration after refresh.
- Complete move history restoration.
- Captured pieces restoration.
- Undo after restoration.
- Repetition detection after restoration.
- Castling and en passant rights.
- Computer opponent and player colour restoration.
- Guest and account game isolation.
- Saved game clearing after Restart or New Game.

### 15. Total Distinct Technical Checks

| Category | Passed |
|---|---:|
| Automated tests | 198 |
| Database inspection and verification | 11 |
| Database RLS assertions | 9 |
| Total | 218 |

- Failed technical checks: 0.
- Repeated test executions excluded from the total.
- Build and lint verification recorded separately.

### 16. Final Testing Checklist

- [x] Settings utility testing.
- [x] Account settings utility testing.
- [x] Settings Context testing.
- [x] Guest settings integration testing.
- [x] Account settings integration testing.
- [x] Loading and saving error recovery.
- [x] Database structure verification.
- [x] Database RLS security testing.
- [x] Real account settings database verification.
- [x] Full regression testing.
- [x] Production build verification.
- [x] Test fixture lint correction.
- [x] Refresh behaviour investigation.
- [ ] Remaining manual browser persistence confirmation.
- [ ] Production deployment verification.
- [ ] Physical phone synchronization verification.

### 17. Current Regression Baseline

198 automated tests passing.

This is the new regression baseline for subsequent
development sessions.

Session 25 local testing completed.
Final deployment and phone verification pending.


### Session 25 — Final Production Verification

Date: 17 December 2026

- [x] GitHub commit and push.
- [x] Cloudflare deployment verification.
- [x] Live website functionality.
- [x] Independent browser synchronization.
- [x] Physical phone synchronization.
- [x] Laptop-to-phone preference synchronization.
- [x] Phone-to-laptop preference synchronization.
- [x] Original roadmap completion requirement.

Final automated regression baseline: 198/198.
Database verification: 11/11.
Database security assertions: 9/9.
Total distinct technical checks: 218/218.

Session 25: COMPLETED.

Known limitation:
Unfinished chess games reset after a full refresh.
Proposed resolution: Supplementary Session 26A.

## Session 26A — Game Resume Testing

- Full regression: 209/210 passed.
- Failed test: White captures a black pawn.
- Targeted verification: 3/3 passed.
- All 210 individual test cases passed across the runs.
- Manual game resume verification: Passed.
- Production build: Passed.
- Bundle size warning: Non-blocking.

The initial capture failure was intermittent.
Its exact cause remains unconfirmed.
No additional code changes were required.
## Session 27 — Games Table Testing

### Database verification
- Games table creation: Passed.
- Expected 14 columns: Passed.
- RLS enabled: Passed.
- Participant-only SELECT policy: Passed.
- Anonymous role permissions: None.
- Authenticated role permissions: SELECT only.
- Service role permissions: SELECT, INSERT, UPDATE.

### Testing scope
Database schema and permissions verified through SQL.
No frontend code was changed.
Full Playwright regression was not repeated.
Runtime multiplayer authorization tests are deferred
until the invite and move functions are implemented.
## Session 28 — Multiplayer Invitation Testing

### Automated regression
- Total tests: 210
- Passed: 210
- Failed: 0
- Duration: 5.5 minutes

### Manual integration verification
- Game creation: Passed.
- Invitation link sharing: Passed.
- Two-account connection: Passed.
- Shared initial game position: Passed.
- Automatic invitation recovery after Google login: Passed.

### Production build
- Build successful.
- 100 modules transformed.
- JavaScript bundle: 642.02 kB.
- Gzip size: 188.89 kB.
- Bundle size warning remains non-blocking.

New invitation functionality was verified manually.

## Sessions 29–31 — Online play

### Combined regression and build
- Playwright regression suite passed 210/210 in 5.6 minutes. No failures.
- Vite production build succeeded in 641 ms with 104 modules. Main JS was 649.10 kB (191.38 kB gzip). The chunk-size warning remains.

### Two-account manual checks
- Session 29: Both accounts exchanged moves and saw checkmate. A saved game replayed to the exact database FEN after 33 plies, ending 17. Qe8# (1-0).
- Session 30: Immediate local moves, opponent updates and missed-move recovery after reconnecting without refresh worked. Latency was observed manually.
- Session 31: Abort, resignation, draw and rematch offers, acceptance and rejection, swapped colors and automatic navigation worked on both screens.

### Separate local checks and remaining coverage
- Simulated backend tests covered invalid moves, out-of-turn requests and conflicting writes. Local browser tests covered rollback and stale events. Local database tests covered duplicate rematch acceptance.
- These checks are separate from the 210-test suite. Live invalid-request rejection and live rollback were not independently verified.
- Session 32 will cover page refresh, Wi-Fi recovery and opponent disconnection status.

## Session 32 — Reconnect

### Live two-player checks

Both players saw connection status. The opponent disconnect indicator appeared after connection loss. Reconnecting restored the latest position automatically. Refreshing the game preserved the saved position.

### Regression and targeted follow-up

- The full Playwright run passed 209 of 210 tests in 5.8 minutes. “Undo restores a captured piece” timed out waiting for the captured black pawn before clicking Undo.
- The original test passed three consecutive isolated reruns. The cause remains unconfirmed.
- After adding source and destination assertions to the move helper in `tests/undo.spec.js`, all six Undo tests passed in 20.9 seconds. Oxlint reported zero warnings and zero errors for that file.
- The full suite was not repeated after the test-only change. Watch for recurrence in the next regression run.
- Vite built 105 modules in 931 ms. Main JavaScript measured 650.98 kB (191.93 kB gzip). The chunk-size warning remains.


## Sessions 33–37 — Premoves, game security and clocks

### Session 33 — Premove

- Two players confirmed all six live checks covering selection, highlighting, automatic execution, manual cancellation and invalid move cancellation.
- Playwright passed 210/210 in 5.2 minutes. The Vite build succeeded in 513 ms. Main JavaScript was 652.62 kB (192.60 kB gzip).

### Session 34 — Game security

- Live database checks confirmed the restricted grants. PostgreSQL rejected an authenticated direct update with SQLSTATE 42501.
- The local move handler matched the tested source. Simulated requests rejected an opponent’s move, a wrong-color move and an illegal pawn move without changing the game. The legal control succeeded. Live invalid-request rejection remains unverified.

### Session 35 — Server clocks

- Two-player testing in one clock-enabled test game confirmed the opening delay, turn switching and refresh recovery. Local tests covered increment arithmetic, preserving untimed games and reloading with a browser clock offset.
- Playwright passed 210/210 in 7.8 minutes. Vite built 108 modules in 730 ms. Main JavaScript was 654.72 kB (193.21 kB gzip). The bundle-size warning remains.

### Session 36 — Timeout and leaving

- Live Supabase checks passed 8/8 material examples. Both players sent recent heartbeats. The scheduler was verified as configured and paused.
- Local checks covered expiry, inactivity, untouched untimed games, repeat cleanup and result messages. Some timeout tests used simulated material outcomes. The material helper does not decide every position where mate is impossible.
- Live automatic termination, including the both-browsers-closed case, still needs verification after activation. Check that an expired player cannot change the result with a game control before cleanup runs.

### Session 37 — Time controls

- Local tests verified all eight initial balances and increments, joining without replacing the preset, the legacy 10+0 default and six rejected inputs. Browser checks covered selection at 360 px and 1280 px with simulated requests.
- The patch passed Oxlint and the whitespace check. The game-invite deployment succeeded. Both players reported matching time-control labels in the two-account test. Live increment behavior for new invitations remains pending clock activation.
- The next scheduled full Playwright run and production build are after Session 38. The next five-session documentation update covers Sessions 38–42.


## Sessions 38–42 — Matchmaking, spectators, ratings and game history

### Session 38 — Find Opponent

- Two-account matchmaking checks passed. Playwright passed 210/210 in 5.2 minutes. Vite built 114 modules in 614 ms. Main JavaScript was 660.57 kB (194.92 kB gzip).

### Session 39 — Play comfort

- Manual checks confirmed the 10-second warning, cancellation and confirmation of resignation, and New Opponent search with the same time control. White promoted automatically to a queen and Black manually selected a knight. The temporary Session 39 clock trigger was removed.

### Session 40 — Watch and production rollout

- A signed-out third browser saw both players, clocks, live moves and the final result. The spectator could not move pieces or access game controls. Local database checks covered read-only access and the result visibility window.
- After the Phase 6 deployment, the scheduler was confirmed active at 10-second intervals. In a new production 1+0 game, White ran out of time after 1. e4 e5. Both players saw Black win without refreshing.
- The production check used open browsers. Automatic timeout with both browsers closed and a game control submitted just after expiry remain unverified.

### Session 41 — Glicko-2 ratings

- Two profiles received six initial rating rows. The calculation passed the published Glicko-2 example. Local tests covered duplicate prevention, rollback, pool separation, casual and aborted games, and mode-specific matchmaking.
- Live database evidence showed one rated 1+0 Bullet checkmate, result 1-0. The ratings became 1362.31 and 1037.69, with one game each and deviation 290.32. Blitz and Rapid remained at 1200. No live rated Blitz or Rapid result was checked.
- The full Playwright run passed 208/210 in 6.2 minutes. Two navigation tests expected the old Watch heading. After updating both expectations to “Watch live games”, the targeted rerun passed 2/2 in 7.8 seconds. All 210 passed across separate runs.
- Vite built 118 modules in 796 ms. Main JavaScript was 667.58 kB (196.94 kB gzip). The large-chunk warning remains.

### Session 42 — History and replay

- Local browser checks with simulated games passed at 360 px and 1280 px after fixing a mobile overlap. They covered filtering, pagination, replay navigation and missing move history.
- Oxlint reported no warnings or errors in the three JavaScript and JSX files. Manual checks with saved games confirmed the history list, filters, pagination, opponent names, dates, time controls and results.
- Replay checks passed for start, previous, next, last, keyboard arrows, direct move selection, checkmate position, orientation, themes, PGN download, read-only interaction and returning to the filtered list.
- Next scheduled full regression and build follow Session 44. The next documentation batch covers Sessions 43–47.


## Sessions 43–47 — Player statistics, openings and analysis

### Manual and data checks

- **43–44.** Profile statistics and the leaderboard were visible. SQL reported a starting rating and queue default of 100, an enabled floor and nine existing rating rows.
- **45.** The opening build produced 3,865 unique positions with a maximum depth of 36 half-moves. The line 1. e4 c5 matched B20 Sicilian Defense. Manual checks covered opening changes, Undo, Restart, computer play, online play and history.
- **46.** The evaluation score and bar changed with the position in Explore Position.
- **47.** The best-line display was visible locally. A separate browser check used simulated Stockfish replies to verify three variations, arrow changes, Undo, engine toggling and return to the original game.

### Regression

- Playwright completed successfully (210 passed).
- The production build succeeded.


## Sessions 48–52 — Review, import and puzzle checks

### Phase 8

- **48–49.** Manual checks confirmed game review, both accuracy scores and navigation by clicking the graph.
- **50.** The isolated browser check covered PGN and FEN round trips, replay, invalid input and the position editor at 360 px. The production build succeeded with a bundle size warning.
- **Regression.** 209 of 210 tests passed. The failed pawn capture stopped at 1. e4 d5. The gameplay helper now waits for each legal move to complete. All 16 gameplay tests passed after that change. The full suite was not rerun at that checkpoint.

### Phase 9

- **51.** The plain CSV fallback scanned 5,169,862 rows. Supabase confirmed 10,000 distinct FENs and 2,000 puzzles in each of five rating bands. Total storage including indexes was 3,464 kB. RLS was enabled. Neither guests nor signed-in users had direct SELECT access.
- **52.** Lint passed on the four checked files. Manual testing confirmed the puzzle page worked after deployment. The isolated browser test completed ten rounds with simulated data and checked an underpromotion. A separate solver check accepted four different mates in one. Ten consecutive live solves were not separately recorded.

Next scheduled full regression and production build are in Session 53.


## Sessions 53-57 - Puzzle and lesson checks

- **53.** Manual checks confirmed rated puzzle play and the revised capture ring. All 210 Playwright tests passed in 6.0 minutes. The production build passed.
- **54-55.** Manual checks confirmed the daily puzzle and timed rounds, including personal bests. The updated puzzle-play function was deployed.
- **56.** The Supabase access test passed and rolled back its temporary data. Admin writes succeeded. Player writes and self-promotion were blocked. Guests could read published content only. Lesson admin membership was verified separately. All 210 Playwright tests passed in 7.5 minutes. The production build passed with a bundle size warning.
- **57.** Supabase returned the published Back-rank mate lesson. The local site showed completion after Ra8#. The user confirmed the corrected apostrophes. Isolated browser tests at widths of 375 and 1250 pixels used a simulated Supabase connection to check hints, Ra4 feedback, Ra8# and replay. The Session 56 regression run predates this lesson.

Run only tests specific to each session's changes. At Session 85 and every five sessions thereafter, also run full regression, build, update documentation, push to GitHub and verify Cloudflare.

## Sessions 58-62 - Regression and feature checks

- **58.** Supabase confirmed 11 published lessons. The draft navigation was verified. All ten new exercises were solved in an isolated browser using local data.
- **59.** Local browser checks covered the three endgames, promotion, undo and article navigation with simulated Stockfish replies. Live engine responses were not separately confirmed.
- **60-61.** The database showed one accepted friendship. A friend challenge worked manually. Local tests covered cancellation, decline, expiration and duplicate acceptance.
- **62.** Messaging permissions and Realtime publication checks passed. Manual messaging worked. Local tests covered two-way delivery with simulated events, older messages, reporting, blocking and switching conversations.
- **Regression.** The full run passed 209 of 210 tests in 6.1 minutes. The captured-piece image was missing in the Merida settings test. Three isolated retries passed before the helper changed. The production build passed in 756 ms with a bundle size warning.
- **Follow-up.** The settings test now waits for the Merida piece and verifies each move before continuing. The original captured pawn image assertion remains. The cause of the intermittent failure is unconfirmed.

Next scheduled full regression, production build and documentation update are after Session 67.


## Sessions 63-67 - Chat, notifications, clubs and tournaments

- **63.** Manual game chat check confirmed that messages sent during mute stayed hidden after unmuting and new messages appeared.
- **64.** The notification bell appeared in the app. Isolated browser checks with simulated data covered alert navigation and clearing the unread badge.
- **65.** Two-account club checks passed. Local database checks covered membership, post access and owner moderation.
- **66.** The two-account live Arena check passed. A local four-player simulation covered pairing, scoring, new pairings and final standings. The four-account live tournament remains pending.
- **67.** The two-account, one-round live Swiss check passed. Local simulations with game results supplied by the test covered three rounds, distinct opponents, byes and standings. A live three-round tournament needs at least four accounts and remains unverified.

**Session 67 checkpoint (2026-12-25).** Full Playwright run reported 210 passed. Production build succeeded.


## Sessions 68-72 - Daily Chess, Chess960, moderation and security

- **68.** Manual checks confirmed the daily scheduler ran and the correct side lost on time before and after White's first move.
- **69.** The Chess960 verification script passed at this checkpoint.
- **70.** Two-account checks covered dashboard access, reporting, warnings, bans, offline play and restoration of online play.
- **71.** Manual dashboard and Stockfish scan checks passed. Simulated timing data exercised flagging locally.
- **72.** RLS was enabled on 42 public tables. Selected credential patterns returned no matches in the current nonignored project files and locally available Git history. This scan has limited coverage. Function permissions and keyword counts alone cannot establish server authorization or rate-limit coverage.

**Session 72 checkpoint (2026-12-26).** Playwright reported 210 passed. Production build succeeded. Security review remains open.

## Sessions 73–77 — Checkpoint coverage

- **73.** All 40 support and profile checks passed on the clean rerun. An isolated PostgreSQL 17 database with simulated authentication verified self-only reads, rejected a mismatched user, checked confirmation and duplicate handling and allowed only the owner to withdraw. Both test accounts remained. This did not validate a deployed support service.
- **74.** All 16 mobile tests passed, including 21 guest routes at 320 × 568 and 740 × 360, local touch checkmate, review, restart, and computer-game visibility. These were Chromium emulations.
- **75.** The production-preview check verified Chromium installability, icon sizes, the prompt handler with a simulated prompt, offline navigation and reconnect. Physical device installation remains unconfirmed.
- **76.** All 42 targeted checks passed. The nine language and support cases passed again after separating the language hook. Coverage included language switching during a game, reload, orientation, blocked storage and Hindi navigation.
- **77.** The metadata suite checks initial home resources, same-document navigation, language changes, browser Back and indexing directives for game history. The production preview script checks the HTML served for every public route before JavaScript runs.

Repeat the browser suite with npm run test:e2e, build with npm run build, and run node scripts/check-pwa.mjs and node scripts/verify-chess960.mjs separately. Use isolated test configuration for backend-dependent checks. Do not test deletion against live accounts.

### Session 77 checkpoint — 30 December 2026

- Full Playwright run with one worker and a local-only Supabase URL took 5.8 minutes. **222 passed, 2 failed out of 224.** The two failures were the public profile read and guest profile update-denial tests in tests/profiles.spec.js. Both require a reachable Supabase REST endpoint. The isolated address has no REST server and DNS for the project host failed in this workspace. Retest those two against a reachable test project. Do not count them as passes.
- A separate read-only transaction through the Supabase connection ran as anon, read one public profile ID without returning its value and confirmed no UPDATE privilege on the bio column. No profile update was attempted against the live project. This does not establish the HTTP response code.
- Three fresh Chromium sessions per build at 360 × 800, 150 ms latency, 200,000 bytes/s down, 90,000 bytes/s up and service workers disabled. Measured elapsed time from navigation to Play Online visibility in Vite preview. Before the changes the samples were 5654, 5419 and 5412 ms. After the changes they were 1362, 1414 and 1349 ms. Median improved from 5419 to 1362 ms. Initial JavaScript measured by gzipping requested build files went from 222,377 to 158,230 bytes (29% smaller). Local emulation does not predict a specific device or production load time.
- Production build passed with no large-chunk warning. The preview served distinct titles and matching descriptions on all 17 public routes. PWA installability, icons, prompt simulation, cache contents, offline fallback and reconnect passed. Chess960 passed 960 unique starts and 3,840 clear-path castling checks.
- The full run revealed a React warning when a capture ring overlapped the last-move background. The board now uses backgroundImage for the ring and check indicator, leaving backgroundColor independent. A new regression case covers deselecting the attacking pawn. The phone layout check also waits for the shared lazy-route loading indicator.
- After the highlight fix and SDK bundle split, 39 of 40 targeted checks passed together. The new capture-ring check initially read the square’s base colour. After targeting the child that draws the highlight, the isolated retry passed with the original colour and gradient assertions. The suite now contains 225 tests. The complete 225-test suite has not been rerun.
### Session 80 release checks | 31 December 2026

- The local suite ran against an isolated backend address. 223 of 231 passed on the first run. Eight navigation tests hard-coded port 5173 instead of using the configured origin. After correction, all 35 email, mobile and navigation cases passed, covering all eight failures. All nine help and language checks passed after the privacy copy update.
- Two HTTP profile cases were excluded because the shell could not reach Supabase. A separate read-only check as anon confirmed public profile reads and no bio update privilege. This does not verify REST response codes.
- The owner confirmed live email delivery and successful sign-in. Mocked browser checks covered expiry, retry, credential clearing, reload and logout. Production build, 17 route documents, PWA checks, 960 starts and 3,840 castling cases passed.
- PostgreSQL 17 with two synthetic accounts verified request ownership, guest denial, direct write denial, duplicate rejection, confirmation, withdrawal and account preservation. Live grants and the owner policy were verified after the support migration.
- Supabase reported 31 tables with RLS and no policy, two anonymous and 29 authenticated privileged function warnings and a leaked password protection warning. The anonymous entries are chess_leaderboard and rls_auto_enable. Keep the function authorization review open. No grants were broadly removed.

### Session 81 — 31 December 2026

- Run node scripts/check-puzzle-battle.mjs with PostgreSQL 17 tools on PATH and Playwright Chromium available. The script uses a disposable local database, synthetic accounts and puzzles, and two browser contexts. Browser requests for the battle RPC run the migration's SQL locally through a test adapter.
- Passed on desktop and 360px mobile. Both players scored, saw the other score and finished with the same 2–1 result. Checks covered invitation expiry, restricted accounts, countdown, a third player, duplicate moves, reloading mid-puzzle, three mistakes and a simulated clock expiry. Build and targeted lint passed.
- Verified live RLS, no direct table permissions for guests or players, no guest RPC access and authenticated RPC access. The two additional advisor findings reflect the private table without policies and the authenticated security-definer function. Two real accounts have not played on production.

### Session 82 checkpoint - 31 December 2026

- Chromium, two workers, isolated Supabase address, 4.0 minutes. 234 passed out of 236. The two failing tests in tests/profiles.spec.js require a reachable Supabase REST endpoint. DNS lookup for the project returned ENOTFOUND. A separate read-only live SQL check as anon confirmed public profile reads and no bio UPDATE privilege. HTTP status and error codes remain unverified.
- All three puzzle review tests passed with mocked network responses. Coverage included device persistence after a miss, retry and restart, 320px layout, validation, theme and rating combinations, empty results, and unrated archive and account retries.
- Run node scripts/check-puzzle-battle.mjs with PostgreSQL tools on PATH. It also runs scripts/verify-puzzle-library.sql against synthetic data and rolls back those fixtures. Archive cutoff, pagination, theme boundaries, account isolation, guest restrictions, rating eligibility and battle tests passed.
- After installing puzzle_library, a live guest query returned a fork within the requested range without solution moves. The archive returned one previous date. The advisor lists 32 tables with RLS but no policy, three anonymous and 31 authenticated privileged function findings and a password protection warning. The new function is read-only and exposes guest custom selection and archive access. Its missed mode requires an authenticated identity.
- Production build, 17 route documents, PWA checks, all 960 starts and 3,840 castling checks passed. Project lint reported 155 warnings and no errors. Targeted Session 82 lint was clean.

### Pre-83 roadmap audit — 31 December 2026

- Follow-up review covered permissions for 45 public tables and 70 functions. Removed guest and authenticated execution of the RLS maintenance helper. The event trigger remains enabled and service access remains available. Supabase now reports two guest and 30 authenticated privileged-function warnings. These counts do not replace role-specific tests.
- The private backup verification script decrypted the application snapshot and verified its SHA-256 and per-dataset counts in a disposable PostgreSQL 17 cluster. The source archive passed integrity checks and the 10,000 puzzle rows matched the hosted table. The test did not restore a complete Supabase instance.

- GitHub main still points to f45edb8. Local Git cannot resolve github.com. The five deployed function bundles matched the local source after line-ending normalization, including the shared rate limiter. All 45 public tables had RLS. The latest game cleanup, daily deadlines and rate-limit cleanup jobs succeeded. These are configuration and deployment checks, not a completed authorization audit.
- Supabase reported 32 informational entries for RLS tables without policies, three guest and 31 signed-in privileged-function warnings, and the leaked-password setting warning. Review intended access before changing grants. The two performance findings about multiple permissive policies are separate.
- Run scripts/verify-profile-save.sql with psql -X -v ON_ERROR_STOP=1 against a new disposable PostgreSQL cluster from the repository root only. Local checks passed for automatic profile creation, guest reads and denied edits, avatar-only saves, detail saves requiring usernames, duplicate rejection and cross-account isolation. The live trigger is enabled and the counts of total and unnamed profiles were unchanged. The live avatar policies restrict writes to the current account folder.
- Targeted Chromium run passed 70/71 during the change. The old empty-username test expected an optional username. The revised profile suite passed 37/37, including an explicit blank username rejection test. Computer, mobile portrait, PGN, language and support checks passed. Production build passed. The two separate profile REST failures from Session 82 remain open.
