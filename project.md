# PROJECT.md

## Current checkpoint - Session 115 of 115

Session 115 added Play > Chess Clock at /play/clock and Clock in the mobile preview. Choose a time control and press Start for White. Tap the active side after each move. Pause before resetting. The timer stays local to the open page. Sessions 111–115 reached GitHub main at 6dd812910ccf3c35c3a7dc39a6973660e592ded8. The live clock URL returned the expected page title.

Audit repairs, 2 January 2027. The complete suite passed in a single run. Guest support and Beta share an approved public address. Board snapshots, small phone spacing and avatar cleanup are included. See testing.md for database replay and LAUNCH.md for remaining checks. Older entries are historical.

Session 114 added Android and iPhone guest preview projects. See MOBILE.md for builds, phone testing and store requirements. Chromium and WebKit passed. Native compilation and physical phone testing remain open. Android Studio and SDK installation are on hold at the owner's request.

Sessions 101-110 were published on GitHub at 97e4d716da236d0627f5737a045083ff7f5c617a. The release checkout at C:/workspace/chess-release105 has the same tree with different commit IDs. Base the next release on GitHub main.

Session 113 added Profile > Membership. The localhost simulator unlocks a bonus knight fork lesson and hides a Home promotion. A refund restores Free. The proposed ₹99 pass is a test value only. Razorpay test links are optional and still need a provider sandbox test with credentials. Production payments and ads remain disabled. See MEMBERSHIP.md for hosting review and rollout steps.

Session 112 added Watch > Engine Matches at /watch/engines. Two local Stockfish workers play a standard game or a short rook or queen ending. Each side has eight level choices. Viewers can change speed, pause, resume, flip the board and open a paused or finished match in Analysis. Matches are unrated and last only in the current page. Changes remain local.

Session 111 added Learn > Coaches & Classroom. A host controls both colors, shares a read-only student link and can include an optional Google Meet link. Classroom rooms last up to 24 hours. Local rooms end when Vite restarts. Public listings require an existing player username, coach consent and admin approval. The coach_directory migration is live. The frontend and room code are local.

Session 110 added Watch > Events & Streamers. The event directory displays up to 60 active public Arena, Swiss and Daily tournament boards using the existing spectator feed. Club events are excluded from the directory. News admins can list a YouTube stream after confirming permission and live status, for 1, 2, 4 or 8 hours. The player loads only on request. Admins can end listings early. Supabase has the event_broadcasts migration.

Session 109 added Community > Chess News, Community > Players & Ratings and Learn > Glossary. News publishing and withdrawal require both lesson admin and platform moderator roles and no play ban. Profiles use a username and show site ratings after 10 rated games per category. The searchable glossary contains 27 terms. Supabase has the chess_news_player_cards migration. The frontend remains local.

Session 108 added Learn > Videos at /learn?view=videos. Three original silent endgame lessons cover queen, rook and pawn play. Each has a 20-second WebM video, four timestamped explanations and a link to the same starting position in Practice. Source artwork and rendering are in scripts/build-video-lessons.mjs. The videos are self-hosted. Frontend changes remain local.

Session 107 added Open chat inside online game chat. Typed messages require both players to self-confirm 18+ per game. No birth dates are stored. Both players retain quick phrases and emotes without opting in. Text has a 160-character cap, server-side filters and a shared five-second cooldown. Reports use the existing moderation queue. Message blocks apply across games and private messages. Supabase has the open_chat migration. The frontend remains local.

Session 106 added Community > Vote Chess. Private rooms last 24 hours and support three single-use seats per team. A seat keeps its latest legal vote. The server plays the most popular move at the deadline, breaks ties by notation and awards the other team a win if no one votes. Cloudflare uses room alarms. Local Vite rooms resolve elapsed turns on the next request and expire when Vite restarts.

Session 105 added Community > Clubs > Open club > Club events. Owners can start members-only tournaments or choose an opposing club. Players in both clubs represent the host. Team totals use the existing arena rules of two points per win and one per draw before time expires. Supabase has the club_events migration.

Session 104 added Play > Daily Chess > Daily tournament. Eight signed-in players start two groups of four. The top two eligible players per group advance to a four-player final. Each round is a single round robin with one day per move, unrated. Ties use wins then earlier entry. Supabase has the daily_tournaments migration and checks for completed rounds every minute. The frontend remains local until Session 105.

Session 103 added six original icons under Profile > Player flair. Players with a username can choose or clear an icon beside their name on Profile and in online game chat. Six emotes share the phrase cooldown and blocking rules. Mute hides emotes and prevents delivery during the muted interval. Supabase has the player_flair_game_emotes migration. The frontend remains local until Session 105.

Session 102 added Profile > Achievements. The nine private badges cover 1, 10 and 50 online wins, 1, 10 and 100 distinct solved training or daily puzzles, and 1, 7 and 30 consecutive signed-in days. Daily visits use India time. Opening Achievements awards missing badges from recorded results. Only visits recorded from this feature onward count. Supabase has the achievements_and_daily_visits migration. The frontend is local until the Session 105 release.

Session 101 added Community > Blogs. Signed-in players with usernames can preview and publish up to eight sections per post. Each section can include a diagram from PGN moves or FEN. Guests can read posts and open positions in Analysis. Authors and platform moderators can hide posts. The community_blogs migration is installed on Supabase. The frontend remains local until the Session 105 checkpoint.

Session 100 added Community > Forums. Guests can read public discussions. Signed-in players with usernames can post topics, reply and report posts. Platform moderators review reports, dismiss them or hide a reply or an entire discussion. Removal retains a private record. The community_forums migration is installed on Supabase. The Sessions 96–100 release includes the responsive Variants page and the VariantRoom Worker.

Session 99 added Play > Variants > Custom game and a Custom game button in the Analysis position editor. Set up pieces or load FEN, choose the side to move and select standard chess or one of the seven Session 96 variants. The host plays White and invites Black using a single-use link. Games expire after 24 hours.

Session 98 added Play > Variants > Four players. The host shares three separate one-use links. Play starts after all four seats join. Rooms last up to 24 hours, with seat access saved in the current tab.

- Four-player Chess uses a 14 by 14 cross. Red and Yellow face Blue and Green. Capture either enemy king to win. Pawns promote to queens on their eighth rank. No check, castling or en passant. No legal move draws.
- Bughouse uses two independent boards. A White partners B Black. Captured pieces transfer to the partner's reserve, with promoted pieces reverting to pawns. The first checkmate wins both boards. Stalemate draws.

Session 97 added Duck Chess and Fog of War under Play > Variants. Invite Black with a single-use link. Keep the game tab open for the session. Duck Chess also supports shared devices. Fog responses omit hidden pieces and move history. Vite holds rooms in memory. Cloudflare uses a new VariantRoom Durable Object with 24-hour expiry. The Worker configuration has only been tested locally.

Session 96 added Play > Variants for two players sharing a device. Choose King of the Hill, 3-Check, Atomic, Crazyhouse, Giveaway, Horde or No Castling. Changing variants starts a fresh local game. The standalone page includes the chessops source, licenses and build instructions in public/variants/source. This work remains local until the checkpoint.

Session 95 added vacation to Play → Daily Chess. Signed-in players can reserve up to seven 24-hour days per UTC calendar year. A booking starts immediately, freezes the player's current unexpired turns and gives new turns their full allowance after the break. Moving during vacation is allowed. The other player's clock follows their own vacation status. Days are charged at booking and cannot be refunded. The daily_vacation migration is installed on Supabase. Its private ledger denies direct client access. The existing timeout worker uses the adjusted deadline.

Session 94 added Community → Weekly leagues. Bronze, Silver and Gold use confirmed rated results, with 3 points for wins and 1 for draws. Weeks start Monday at 00:00 UTC. The scheduler closes outstanding weeks at minute 1 of each hour. Equal scores move together. The weekly_leagues migration is installed on Supabase.

Session 93 added Community → Simultaneous Chess. Create up to three casual games, share each invitation with a different person and use Next turn to switch between boards. The host plays White. Board IDs persist per account in this browser. The test uses four isolated browser sessions and simulated online events.

Session 92 added Play → Odds Chess. Choose pieces to remove from the stronger side for an unrated local or computer game. Restart restores the chosen position. Leaving the page ends practice without overwriting regular saves.

Session 91 added explanations in Analysis and Game Review for hanging pieces, material losses, immediate mate threats and recommended knight forks. Board Settings opens one design gallery at a time. Move History scrolls internally to keep the board in view. The PGN and FEN import link is a full-width gold button.

### Session 90 checkpoint

The Sessions 86–90 release at decbf9b includes eight Stockfish difficulty levels from Beginner (400) to Maximum.

Session 90 adds an endgame tablebase to Analysis for seven or fewer pieces. Load a FEN or replay an ending, then choose Check tablebase. Only the displayed position goes to Lichess. Try the suggested move to explore it. Checkmate and drawn positions are handled locally. Positions with castling rights cannot be queried.

Session 89 added Player insights under Profile and Game archive. Each view counts finished online games by opening family, colour, local creation time or estimated final phase. Expand a row for replay links. Eight focused tests passed with simulated account history.

Session 86 added the opening explorer. The Analysis board shows outcomes from 159 selected master games and the signed-in player's latest 100 finished online games with moves. Pick a popular opening or search by name or ECO.

Session 87 added Game archive under Profile and Analysis. Search selected master games or your completed online games by player, opening or ECO, result and date. Replay a game and open the displayed position in Analysis. All eight focused archive and explorer tests passed, including simulated account data.

Session 88 added My library under Profile and Game archive. Signed-in players can save finished games, master games and untimed puzzles to private collections. Read-only links include future additions until revoked. The study_collections migration is installed on Supabase. Both internal tables deliberately deny direct access and have RLS enabled without policies. The isolated PostgreSQL and two-browser checks in scripts/check-study-collections.mjs passed, as did seven archive and puzzle tests. A valid shared link still needs a live owner and guest check.

The chronological notes below include older progress counts and next steps. Use this checkpoint for the current plan.

**Site name:** Chess

**Branding:**
- Style: Modern and professional
- Primary colour: Navy blue (#142B49)
- Secondary colour: White (#FFFFFF)
- Accent colour: Gold (#D9B66F)
- Logo: Original knight chess piece with a modern wordmark
- Tagline: Play. Learn. Master.

**Tools:** React + Vite (JavaScript), chess.js, react-chessboard, Stockfish.js lite, Supabase, Cloudflare Workers static assets, GitHub.

**Rules:**
- The server checks every move and every clock.
- Never put secret keys in website code.
- Row Level Security is on for every table.
- Simple code with short comments.
- Our own name, logo and design.

**Done so far:**
- Installed Node.js LTS, Git and VS Code.
- Created a GitHub account and private repository called my-chess.
- Created Supabase and Cloudflare accounts.
- Decided the website name, branding and colour scheme.

**Next task:**
- Session 5: Create a React + Vite project in JavaScript in the project folder.

Done so far:
- Sessions 1–8: Website setup and deployment.
- Session 9: Chessboard displayed on the Play page.
- Installed chess.js 1.4.0.
- Installed react-chessboard 5.12.4.
- All 32 chess pieces appear correctly.
- Responsive chessboard for mobile and desktop.

Next task:
- Session 10: Legal moves.

Known problems:
- Automatic Cloudflare deployment not yet confirmed.
- Piece movement intentionally disabled until Session 10.

**Known problems:**
- None reported.

- Session 10: Legal chess moves implemented.
- Drag-and-drop movement enabled.
- Illegal moves rejected.
- White and Black turn management implemented.

Next task:
- Session 11: Click-to-move and legal move highlights.

- Session 12: Special chess moves implemented.
- Kingside and queenside castling.
- En passant capture.
- Pawn promotion with four piece choices.

Next task:
- Session 13: Game end detection.
Completed:
- Session 9: Display chessboard.
- Session 10: Legal moves.
- Session 11: Click-to-move and legal move highlights.
- Session 12: Castling, en passant and pawn promotion.
- Session 13: Check, checkmate and draw detection.
- Session 14: Move history and chess notation.

Next task:
- Session 15: Sound effects.
## Phase 2 — Chessboard and Local Gameplay

### Completed features
- Interactive chessboard and legal move validation
- Drag-and-drop and click-to-move
- Castling, en passant and pawn promotion
- Check, checkmate and draw detection
- Game result popup
- Move history and keyboard navigation
- Independent game analysis mode
- Captured pieces and board flipping
- Six board colour themes
- Six chess piece designs
- 17 sound assets prepared
- Sound and legal move indicators toggle
- Browser-persistent settings
- Desktop and mobile credits links

### Pending
- Final asset licence verification
- Production build and GitHub deployment verification

### Next phase
Phase 3 — Stockfish and Computer Opponents
## Phase 3 — Chess Engine and Computer Opponents

### Session 17 — Stockfish Integration

Status: Development completed

- Installed Stockfish 19.0.2
- Integrated Lite single-threaded WASM engine
- Integrated NNUE neural network
- Configured Web Worker
- Created reusable Stockfish engine manager
- Verified UCI communication
- Verified best-move calculation
- Tested search depth 15
- Added GPL v3 licence and developer credits
- Added version-matched source archive
- Downloaded and verified NNUE model
- Removed temporary testing pages

### Engine Test Results

- Best move: e2e4
- Search depth: 15
- Nodes searched: 130620
- Calculation time: 205 ms
- Evaluation: +0.26

### Pending

- Full Stockfish engine hosting
- Final corresponding-source completeness review
- Production deployment verification

### Next Session

Session 18 — Play Against Computer
## Session 18 — Play Computer

**Status:** Development and gameplay testing completed.

### Completed Features

- Dedicated Play Computer page.
- White, Black and Random colour selection.
- Stockfish 19 automatic opponent moves.
- Automatic board orientation.
- Computer thinking indicator.
- Player movement restricted to their own colour.
- Restart and Change Colour functionality.
- Checkmate and draw detection.
- Existing board settings, sounds, move history and analysis mode preserved.
- Local two-player gameplay preserved.
- Home page navigation corrected.

### Engine Configuration

- Engine: Stockfish 19 Lite WASM
- Skill level: 20
- Search depth: 15
- Background Web Worker processing.

### Testing

- Gameplay tests passed: 14/14.
- Production build: Pending verification.
- GitHub push: Pending Phase 3 completion.

### Known Limitations

- Real online multiplayer is not implemented yet.
- Computer difficulty is currently fixed.

### Next Session

Session 19 — Six computer bots with different difficulty levels.
## Session 19 — Six Computer Bots

**Status:** Development and browser testing completed.

### Completed Features

- Six selectable computer opponents.
- Individual Stockfish skill levels and search depths.
- Bot selection cards with unique colours and icons.
- Opponent names and difficulty descriptions.
- White, Black and Random colour selection.
- Start Game functionality.
- Selected opponent thinking indicator.
- Change Opponent / Colour functionality.
- Responsive desktop and mobile-width layouts.
- Existing Sidebar navigation preserved.
- Existing local gameplay and board functionality preserved.

### Testing

- Recovery tests: 4/4 passed.
- Design tests: 8/8 passed.
- Gameplay tests: 15/15 passed.
- Total: 27/27 passed.
- Production build: Pending verification.
- GitHub push: Pending Phase 3 completion.

### Known Limitations

- Bot Elo ratings are not calibrated.
- Actual mobile-device gameplay testing for Session 19 is pending.

### Next Session

Session 20 — Undo, Hint, Resign and PGN Export.
## Session 20 — Game Actions and PGN Export

Status: COMPLETED
Date: 14 December 2026

### Completed Features

- Local game Undo
- Computer game Undo
- Stockfish-powered Hint
- Suggested move highlighting
- Resignation confirmation
- Resignation result popup
- Game locking after resignation
- Computer search cancellation
- PGN file generation and download
- Correct PGN game results
- Computer opponent metadata
- Original game history protection
- Analysis move exclusion from PGN
- Desktop and mobile support

### Testing

- Permanent Playwright testing infrastructure
- 10 automated test files
- 107 automated tests passed
- Zero failed tests
- Production build successful

### Development Progress

- Completed sessions: 20/115
- Overall progress: 17.39%
- Next session: 21
## Session 21 — Connect Supabase

Date: 14 December 2026
Status: Completed — final deployment pending

### Completed
- Reused existing Supabase project.
- Installed @supabase/supabase-js v2.120.0.
- Configured local environment variables.
- Verified sensitive files are ignored and untracked.
- Created src/utils/supabase.js.
- Configured Cloudflare production build variables.
- Verified local Supabase connectivity.
- Verified live Supabase connectivity.
- Removed temporary connection testing code.
- Preserved existing chess functionality.

### Verification
- Full regression suite: 106 passed, 1 failed.
- Failed test passed independently on retest.
- Final smoke tests: 3/3 passed.
- Final production build: Passed in 449 ms.

### Known issues
- Intermittent captured-piece design test failure.
- JavaScript bundle exceeds 500 kB.
- Database permissions and authentication not yet tested.

### Progress
- Phase 4: Accounts
- Completed development sessions: 21/115
- Overall development progress: 18.26%
- Next session: Session 22 — Google login.
## Session 22 — Google Authentication

### Implemented
- Google Cloud OAuth configuration.
- Supabase Google authentication provider.
- Local and production redirect URLs.
- Google OAuth test user configuration.
- Authentication utility functions.
- Reusable AuthButton component.
- Google sign-in and logout.
- Google profile picture and username.
- Authentication session persistence.
- Authentication loading and error handling.
- Responsive authentication styling.
- Guest access to existing chess features.

### Files Created
- src/utils/auth.js
- src/components/AuthButton.jsx
- tests/auth.spec.js

### Files Updated
- src/App.jsx
- src/App.css

### Verification
- Local Google authentication: Passed.
- Session persistence: Passed.
- Logout functionality: Passed.
- Supabase user registration: Passed.
- Mobile appearance: Checked.
- Automated tests: 112/112 passed.
- Production build: Passed.
- Live deployment: Pending verification.

### Known Issues
- JavaScript bundle exceeds 500 kB.
- Google OAuth application remains in testing mode.

### Status
Local implementation and testing completed.
Production verification pending.
## Session 23 — User Profiles Database

Status: Implementation completed; final regression testing pending.

### Completed Features

- Created the Supabase profiles table.
- Connected profiles with authenticated users.
- Enabled automatic profile creation for new users.
- Created profiles for existing users.
- Enabled automatic profile update timestamps.
- Enabled Row Level Security (RLS).
- Configured public profile reading.
- Restricted profile editing to the profile owner.
- Protected system-managed columns.
- Configured Supabase Data API access.

### Database Structure

Table: public.profiles

| Column | Type | Purpose |
|---|---|---|
| id | UUID | Authenticated user ID |
| username | TEXT | Unique username |
| display_name | TEXT | Public display name |
| avatar_url | TEXT | Profile image |
| bio | TEXT | User biography |
| country | TEXT | User country |
| created_at | TIMESTAMPTZ | Profile creation time |
| updated_at | TIMESTAMPTZ | Last update time |

### Security Configuration

- Guests can read public profiles.
- Guests cannot create, update or delete profiles.
- Authenticated users can update only their own profiles.
- Users cannot directly modify system-managed columns.
- Profiles are automatically created upon registration.
- Profiles are automatically deleted when their auth user is deleted.
- Private authentication information is not stored in public profiles.

### Supabase Data API Configuration

- Profiles table exposed through Data API.
- Row Level Security enabled.
- Automatic exposure of new tables disabled.
- Only required table and column permissions granted.

### Database Migration

File:
supabase/migrations/202612150001_create_profiles.sql

The migration records the database structure, functions,
triggers, policies and permissions.

The existing Supabase database is already configured.
Do not execute this migration again on the existing database.

### Testing

- Manual database security tests: Passed.
- Automatic profile creation test: Passed.
- Guest API access: Passed.
- Authenticated API access: Passed.
- Authenticated API update: Passed.
- Automated profile tests: 3/3 passed.
- Full regression testing: Pending.

### Known Limitations

- Profile editing interface is not implemented yet.
- Profile avatar management is pending.
- Authenticated API tests are manually verified.
- Migration has not been tested on a fresh database.

### Next Session

Session 24 — Profile Page and Avatar.
---

## Session 24 — Profile Page and Avatar

Date: 15 December 2026
Phase: 4 — User Accounts
Status: Implementation completed locally

### Features Implemented

- Dedicated user profile page.
- Guest sign-in interface.
- Automatic profile loading after authentication.
- Display name, username, country and biography.
- Profile editing and saving.
- Google profile picture fallback.
- Custom avatar upload.
- Avatar preview before saving.
- Avatar replacement and previous image cleanup.
- Loading, success and error messages.
- Responsive desktop and mobile profile layout.
- Fixed mobile Credits & Licences link positioning.

### Profile Validation

- Username: 3–30 characters.
- Username supports lowercase letters, numbers and underscores.
- Display name: maximum 50 characters.
- Country: maximum 60 characters.
- Biography: maximum 500 characters.
- Optional empty fields are stored as NULL.
- Duplicate username error handling.
- Frontend and database-level validation.

### Avatar Configuration

- Supabase storage bucket: avatars.
- Public image access.
- Maximum file size: 2 MB.
- Supported formats: JPEG, PNG and WebP.
- Unique filenames generated using UUIDs.
- Separate storage folder for each user.
- Previous avatar cleanup after successful replacement.

### Database Changes

Created four avatar storage RLS policies:

- Users can upload own avatars.
- Users can read own avatar records.
- Users can update own avatars.
- Users can delete own avatars.

Added four profile validation constraints:

- profiles_username_format_check
- profiles_display_name_length_check
- profiles_country_length_check
- profiles_bio_length_check

### Security Verification

- Guest avatar upload restriction verified.
- Cross-user avatar upload restriction verified.
- Cross-user avatar update restriction verified.
- Cross-user avatar deletion restriction verified.
- Owner avatar upload and replacement verified.
- Previous avatar deletion verified.
- Automatic profile creation verified using a second Google account.
- All 9 avatar security checks passed.

### Files Created

- src/pages/ProfilePage.jsx
- src/utils/avatar.js
- src/utils/profileValidation.js
- tests/profile-page.spec.js
- supabase/migrations/202612150002_profile_avatars_and_validation.sql

### Existing Files Updated

- src/App.jsx
- src/App.css
- src/components/Sidebar.jsx
- tests/mobile.spec.js
- tests/navigation.spec.js

### Automated Testing

- New profile page tests: 8/8 passed.
- Profile validation tests: 12/12 passed.
- Avatar validation tests: 10/10 passed.
- Avatar path validation tests: 6/6 passed.
- Total new tests: 36/36 passed.
- Initial full regression: 149/151 passed.
- Corrected navigation tests: 2/2 passed.
- Combined verified test coverage: 151/151.
- Remaining known test failures: 0.

### Production Build

- Build status: Successful.
- Vite version: 8.4.2.
- Modules transformed: 91.
- Build duration: 777 ms.
- JavaScript size: 625.87 kB.
- JavaScript gzip size: 183.70 kB.
- CSS size: 26.25 kB.
- CSS gzip size: 5.76 kB.
- Build errors: 0.

### Known Limitations and Future Improvements

- JavaScript chunk size exceeds 500 kB.
- Code splitting and bundle optimization deferred.
- Avatar validation checks MIME type and file size,
  not actual image contents.
- Avatar images are publicly accessible through their URLs.
- Avatar cleanup may fail if storage operations fail.
- Concurrent avatar updates require further testing.
- Header avatar synchronization remains a future improvement.
- Google OAuth remains in Testing mode.
- Consolidated migration has not been tested on a fresh database.
- Full test coverage was verified across separate test runs.

### Deployment Status

- Local implementation: Completed.
- Supabase database changes: Applied.
- Automated testing: Completed.
- Production build: Successful.
- GitHub commit: Pending.
- GitHub push: Pending.
- Cloudflare deployment: Pending.

### Next Session

Session 25 — Saved User Settings.

---

---

## Session 25 — Saved User Settings

Date: 15 December 2026
Phase: 4 — User Accounts
Status: Local implementation and testing completed.
Production deployment and phone verification pending.

### Features Implemented

- Account-based board theme persistence.
- Account-based chess piece design persistence.
- Account-based sound preference persistence.
- Account-based legal move dots persistence.
- Automatic settings loading after authentication.
- Automatic settings initialization for new accounts.
- Independent guest settings using localStorage.
- Automatic guest preference restoration after logout.
- Separate preferences for each authenticated account.
- Shared settings across local and computer gameplay.
- Optimistic settings updates.
- Sequential saving of rapid preference changes.
- Loading, saving, success and error messages.
- Retry functionality for failed loading and saving.
- Reset settings to default preferences.
- Protection against outdated authentication responses.
- Existing local board orientation preserved.
- Existing gameplay and Stockfish functionality preserved.

### Database Configuration

Table: public.user_settings

| Column | Type |
|---|---|
| user_id | UUID |
| board_theme | TEXT |
| piece_theme | TEXT |
| sound_enabled | BOOLEAN |
| show_legal_moves | BOOLEAN |
| updated_at | TIMESTAMPTZ |

- Primary key linked to auth.users.
- Automatic deletion when the associated user is deleted.
- Board theme and piece theme validation constraints.
- Automatic updated_at timestamp trigger.
- Row Level Security enabled.
- Authenticated users can read, insert and update their own settings.
- Cross-account access restricted.
- Anonymous database access restricted.
- Direct settings deletion restricted.

### Default Preferences

- Board theme: green.
- Piece theme: cburnett.
- Sound effects: enabled.
- Legal move dots: enabled.

### Files Created

- src/utils/settings.js
- src/utils/accountSettings.js
- src/context/SettingsContext.jsx
- src/context/useSettings.js
- tests/settings-utility.spec.js
- tests/account-settings-utility.spec.js
- tests/settings-context.spec.js
- tests/guest-settings.spec.js
- tests/account-settings-integration.spec.js
- tests/fixtures/settings-context.html
- tests/fixtures/settings-context.jsx
- tests/fixtures/mock-settings-supabase.js

### Existing Files Updated

- src/App.jsx
- src/components/ChessBoard.jsx
- src/components/BoardSettings.jsx

### Automated Testing

| Testing category | Passed |
|---|---:|
| Local settings utility | 12/12 |
| Account settings utility | 14/14 |
| Settings Context | 10/10 |
| Guest settings integration | 3/3 |
| Account settings integration | 8/8 |
| Total new automated tests | 47/47 |
| Previous regression tests | 151/151 |
| Full regression suite | 198/198 |

- Full regression duration: 5 minutes.
- Failed tests: 0.
- Pass rate: 100%.
- Final Settings Context retest: 10/10 passed.

### Database Verification

- Database inspection and verification: 11/11.
- RLS behavioral security assertions: 9/9.
- Total registered users: 2.
- Total user profiles: 2.
- Both accounts have independent settings records.
- Orphan settings records: 0.
- Real account preference saving verified.
- Independent preferences confirmed in Supabase.
- Temporary security test changes rolled back.

### Total Technical Verification

- Automated tests: 198.
- Database inspection and verification: 11.
- Database security assertions: 9.
- Total distinct technical checks: 218.
- Failed technical checks: 0.

Repeated test executions are not counted as new tests.

### Production Build

- Build status: Successful.
- Vite version: 8.4.2.
- Modules transformed: 95.
- Build duration: 707 ms.
- JavaScript size: 633.41 kB.
- JavaScript gzip size: 185.98 kB.
- CSS size: 26.25 kB.
- CSS gzip size: 5.76 kB.
- Build errors: 0.

### Code Quality

- Full project lint: 156 warnings and 0 errors
  before the final test fixture correction.
- New test fixture warning corrected.
- Final fixture lint: 0 warnings and 0 errors.
- Existing ChessBoard lint warnings: 30.
- Full-project warning baseline not established.
- Git whitespace verification passed.
- LF/CRLF conversion notices are non-blocking.

### Refresh Behaviour Investigation

The user reported that unfinished chess games return
to the starting position after refreshing the page.

Investigation included:

- Previous committed ChessBoard implementation.
- Current ChessBoard implementation.
- Previous and current browser storage usage.
- Git commit messages.
- Original development roadmap.
- Existing project.md and testing.md documentation.

No evidence of previously implemented automatic
unfinished game restoration was found.

Board preferences are persistent, but unfinished
local and computer games are not currently persistent.

This limitation is not established as a Session 25
regression.

### Known Limitations and Future Improvements

- Unfinished games reset after a full page refresh.
- Game state and move history are not automatically saved.
- Computer opponent selection is not persistent.
- Cross-device settings synchronization requires
  refreshing or reopening the receiving device.
- Instant real-time settings synchronization is not implemented.
- Failed unsaved preferences may be lost when closing
  the website or signing out.
- Concurrent updates to the same preference use
  the last successful database write.
- JavaScript bundle exceeds 500 kB.
- Existing lint warnings require future cleanup.
- Google OAuth remains in Testing mode.
- Local Wi-Fi authentication redirects to the production
  website due to redirect configuration.
- Fresh database migration testing is pending.

### Deployment Status

- Local implementation: Completed.
- Supabase database changes: Applied.
- Automated regression testing: Completed.
- Database security testing: Completed.
- Production build: Successful.
- Database migration file:
  supabase/migrations/202612150003_create_user_settings.sql
- Database migration already applied to Supabase.
- Fresh database migration testing remains pending.
- GitHub commit: Pending.
- GitHub push: Pending.
- Cloudflare deployment: Pending.
- Physical phone synchronization: Pending.
- Remaining manual persistence checks: Pending confirmation.

### Development Progress

- Completed original roadmap sessions: 24/115.
- Overall confirmed progress: 20.87%.
- Phase 4 completed sessions: 4/6.
- Phase 4 confirmed progress: 66.67%.
- Session 25 is awaiting final deployment verification.

### Next Session

Session 26 — Account Security Check.

### Proposed Supplementary Session 26A

Save and Resume Unfinished Games.

Requirements:

- Automatically save completed moves.
- Restore unfinished local games after refresh.
- Restore unfinished computer games after refresh.
- Preserve complete move history.
- Preserve captured pieces.
- Preserve undo functionality.
- Preserve repetition detection.
- Preserve castling and en passant rights.
- Remember computer opponent and difficulty.
- Remember player colour.
- Separate guest and authenticated game data.
- Prevent cross-account game access.
- Correctly clear saved games when starting a new game.
- Add dedicated automated restoration tests.
- Run full regression testing.

This supplementary session will not change the
original 115-session roadmap numbering.

After Session 26A, continue with Session 27
according to the original roadmap.


### Session 25 — Final Completion

Completion date: 17 December 2026
Status: COMPLETED

- GitHub implementation commit: ede7bd9.
- Cloudflare production deployment verified.
- Live website functionality verified.
- Independent browser synchronization verified.
- Physical laptop and phone synchronization verified.
- All four account preferences synchronize correctly.
- Original roadmap completion requirement satisfied.

Development progress:

- Session 25: 100%.
- Phase 4: 5/6 sessions completed.
- Overall completed sessions: 25/115.
- Overall development progress: 21.74%.

Next task:
Session 26 — Account Security Check.

Proposed supplementary task:
Session 26A — Save and Resume Unfinished Games.

## Session 26A — Game Resume

Status: Completed

### Implemented
- Restore unfinished local chess games after refreshing.
- Restore unfinished computer games after refreshing.
- Preserve move history and computer opponent configuration.
- Separate guest and account game data.
- Preserve existing board settings and orientation.
- Clear saved games after completion or restart.
- Handle invalid saved data safely.

### Progress
- Session 26A completed as a supplementary session.
- Original roadmap: 26/115 sessions completed.
- Overall progress: 22.61%.
- Next: Phase 5 — Session 27 — Online Games Database.

### Limitation
Game persistence is browser-local, not cross-device.
## Session 27 — Games Table

Status: Completed

### Implemented
- Created public.games with 14 columns.
- Added player references, FEN, PGN, game status,
  result, end reason, time control and rated status.
- Added move counter, timestamps and player indexes.
- Added database constraints and timestamp trigger.
- Enabled Row Level Security.
- Restricted game reads to participating accounts.
- Prevented direct browser writes.
- Granted trusted server read, insert and update access.

### Migration
supabase/migrations/202612190001_create_games.sql

### Progress
- Completed sessions: 27/115
- Overall progress: 23.48%
- Current phase: Phase 5 — Online Play
- Next: Session 28 — Invite Link
## Session 28 — Multiplayer Invite Links

Status: Completed

### Implemented
- Installed Supabase CLI and initialized configuration.
- Created and deployed game-invite Edge Function.
- Added authenticated game creation and joining.
- Added Play a Friend interface.
- Added invitation link generation and copying.
- Added participant-specific board orientation.
- Added automatic opponent detection.
- Added sessionStorage invitation recovery after login.
- Preserved local and computer gameplay.

### Current limitations
- Online moves remain disabled until Session 29.
- Opponent detection uses five-second polling.
- Realtime synchronization is planned for Session 30.

### Progress
- Completed sessions: 28/115
- Overall progress: 24.35%
- Phase 5 — Online Play
- Next: Session 29 — Server Checks Moves

## Sessions 29–31 — Online play

Phase 5 • 31 of 115 sessions completed (26.96%) • 84 remaining

### Session 29 — Server checks moves
- Deployed make-move. The server checks the account, player, turn and move legality with chess.js 1.4.0.
- Replays PGN and saves FEN, PGN, ply count and game results. Conditional updates prevent competing moves from claiming the same ply.
- Added online click and drag controls, promotion choices and legal move indicators. Threefold repetition and the fifty-move rule trigger automatic draws.

### Session 30 — Live updates
- Enabled Supabase Realtime for public.games. The board previews moves immediately and restores the confirmed position on rejection.
- Refreshes game state after reconnecting. Falls back to five-second reads when the live channel is unavailable.

### Session 31 — Game controls
- Deployed game-control for resignation, draw offers and replies, abort before the first move, and rematch offers and replies.
- Added state_version for actions between moves. The rematch transaction links one new game, swaps colors and preserves game settings.
- Both players automatically enter an accepted rematch. Reopening an older result leaves the history accessible.

### Next — Session 32, Reconnect
Verify refresh and Wi-Fi recovery, then show when the opponent disconnects. Online clocks remain inactive.

## Session 32 — Reconnect

Phase 5 • 32 of 115 sessions completed (27.83%) • 83 remaining

- Active online games show when the opponent connects, disconnects or returns. Each player publishes presence on a private topic for their color. Both players can read both topics.
- The indicator waits four seconds after seeing no opponent sessions, allowing time for a quick refresh. Network failure detection can take longer.
- When the local browser goes offline, the board pauses moves and hides the opponent indicator. The room retries joining when connectivity returns and reloads the latest saved position.
- Updated the Undo test helper to verify each piece reaches its destination and leaves its original square before the test continues.

### Next — Session 33, Premove


## Sessions 33–37 — Premoves, game security and clocks

Phase 6 • Development through Session 37 of 115 (32.17%) • 78 remaining

### Phase 5 — Online play

- **33 — Premove.** A player can queue one move during the opponent’s turn by clicking or dragging. The board highlights it and allows cancellation. After the opponent moves, the client checks legality against the confirmed position and sends valid moves for server validation. Premove promotions default to a queen.
- **34 — Game security.** Reviewed turn and move validation and verified that authenticated users cannot directly update games. Phase 5 was pushed to main in commit `5beea4b`.

### Phase 6 — Clocks and matching

- **35 — Server clocks.** PostgreSQL stores remaining milliseconds and the last move timestamp. Both opening moves are untimed. From White’s second turn, the server deducts elapsed time and adds the increment after each accepted timed move. The browser estimates server time to display the countdown and reloads the saved position after refresh.
- **36 — Timeout and leaving.** Added timeout results, common insufficient-material checks, 15-second player heartbeats, and cleanup for abandoned openings and expired invitations. For eligible games, the cleanup rules allow two minutes of opening inactivity and expire waiting invitations after 24 hours. Once both opening moves are made, the clock governs disconnections.
- **37 — Time controls.** Play a Friend supports Bullet (1+0, 2+1), Blitz (3+0, 3+2, 5+0) and Rapid (10+0, 15+10, 30+0). The deployed game-invite function validates presets, defaults to 10+0 for older clients, and preserves the host’s choice on join.

### Rollout still pending

- Local frontend changes and the deployed invitation backend are at different stages. The temporary clock trigger targets a single test game. New invitations can store a preset before the countdown is enabled.
- Coordinate the frontend release with `202612230004_activate_game_clocks.sql`, which removes the temporary trigger and enables clocks for new games. Existing games stay untimed. Include `clock_enabled` in game reads once the column exists and hide clocks on untimed games.
- The `chess-game-cleanup` job is configured every 10 seconds and paused. Enable it after the clock rollout and verify automatic game completion with both browsers closed. Review the timeout and game-control race before rollout.

### Next — Session 38, Find Opponent

Match players by time control and rating, with protection against competing matches.


## Sessions 38–42 — Matchmaking, spectators, ratings and game history

**42 of 115 sessions complete (36.52%).** 73 remain. Phase 7 covers ratings and history.

### Phase 6 — Clocks and matching

- **38 — Find Opponent.** Each account can hold one matchmaking ticket. Searches match the same time control and use a rating range that widens with wait time. Players can cancel searches.
- **39 — Play comfort.** The running clock warns at 10 seconds. Players can enable auto-queen for their own turns per account on the current device. Resignation requires confirmation. New Opponent starts another search at the same time control.
- **40 — Watch games.** The public Watch page lists active games, including friend matches. Spectators follow a read-only board, names, clocks and results through a separate feed. Results remain visible for 10 minutes. The underlying games table retains player-only reads.
- **Release update.** Phase 6 reached production in commit `7550ce0`. Permanent clocks are enabled for newly created games. Older games remain untimed. The cleanup job runs every 10 seconds. This supersedes the pending activation notes in Sessions 33–37.

### Phase 7 — Ratings and history

- **41 — Glicko-2.** Each profile starts with separate Bullet, Blitz and Rapid ratings of 1200, deviation 350 and volatility 0.06. Each completed rated game is one rating period. A unique game ID prevents duplicate processing. Both ratings use the original values and update in the same transaction. Casual and aborted games are excluded.
- Matchmaking defaults to Casual. Rated and Casual tickets are matched separately. The server reads the rating for the selected time control. Friend invitations stay casual. New Opponent preserves the game mode.
- **42 — Game history.** Signed-in users reach `/profile/history` through Profile. Finished online games are listed newest first, 12 per page, with mode and result filters. The read-only replay supports move selection, arrow keys, board flipping, saved themes and PGN download. An inconsistent move history falls back to the saved final position.
- **Deployment status.** The ratings database and matchmaking Edge Function are deployed. The latest confirmed frontend release is Phase 6. Sessions 41–42 were checked on localhost.

### Next — Session 43, Stats

Show wins, losses, draws and a rating graph on the profile. Compare totals with game history. The current rating log records a game ID, pool and timestamp. It does not store each player's historical rating values.


## Sessions 43–47 — Player statistics, openings and analysis

**47 of 115 sessions complete (40.87%).** Phase 7 shipped in commit `add5e17`. Phase 8 adds analysis tools.

- **43 — Player statistics.** Profiles show performance and rating history. Beginner computer practice now offers an easier starting point.
- **44 — Leaderboards.** Bullet, blitz and rapid have separate rankings. New ratings and the matchmaking default start at 100.
- **45 — Opening recognition.** The board and history replay show ECO codes and opening names. Rebuild `public/openings.json` with `node scripts/build-openings.mjs ../chess-openings` using the five TSV files from [Lichess chess-openings](https://github.com/lichess-org/chess-openings).
- **46 — Evaluation bar.** Explore Position uses Stockfish to evaluate a variation independently of the original game. Positive scores favour White.
- **47 — Best lines.** Stockfish searches to depth 14 with MultiPV set to three. A green arrow shows the preferred move. The engine toggle hides suggestions and stops analysis. Live online play has no analysis overlay.

Next is Session 48, post-game move classification.


## Sessions 48–52 — Game review and puzzles

**52 of 115 sessions implemented (45.22%).** Phase 8 was pushed in commit `5e2362f`. Phase 9 is in progress.

- **48 — Game review.** Stockfish evaluates completed games at depth 12. Select a classified move to replay its position.
- **49 — Accuracy and evaluation graph.** Each player's estimated accuracy averages move scores of 100 × exp(−loss / 20), with loss in percentage points. The interactive graph follows White's estimated winning chance.
- **50 — Import and export.** The analysis board at `/analysis` loads PGN or FEN, supports replay and position editing, and exports a game or the displayed position. Export studies before leaving.
- **51 — Puzzle database.** The importer selected 10,000 unique positions from the [Lichess CC0 collection](https://database.lichess.org/#puzzles). Source files and the generated CSV stay outside the repository. The importer already plays the opponent's setup move. The stored FEN is the solver's starting position.
- **52 — Puzzle practice.** Guests and signed-in players can practise at `/puzzles`. The public `puzzle-play` function checks UCI moves, returns opponent replies and accepts alternative mates in one. The solved counter lasts for the current visit. Direct client access to the puzzle table remains disabled.

Next is Session 53, individual puzzle ratings and theme filters.


## Sessions 53-57 - Puzzle challenges and interactive lessons

**57 of 115 sessions implemented (49.57%).** Phase 9 was pushed in commit `4083966`. Phase 10 is in progress.

- **53.** Puzzle practice supports individual puzzle ratings, theme filters and rings around legal captures.
- **54.** Players share a daily puzzle that changes at midnight in India. Signed-in players can build a daily streak.
- **55.** Signed-in players have three- and five-minute rounds. Three mistakes end the round. Each duration has its own personal best. Timed play leaves ratings and daily streaks unchanged.
- **56.** Supabase stores courses, lessons and lesson admin membership. PostgreSQL row-level security limits writing to lesson admins. Readers can access published lessons in published courses.
- **57.** The Learn page at `/learn` uses the player's board and piece settings. The first lesson teaches back-rank mate with two hints, move feedback and replay. The browser checks answers for practice. Progress is not saved yet.

Next is Session 58. Review ten beginner lessons before publishing them.

## Sessions 58-62 - Lessons, practice and friends

**62 of 115 sessions implemented (53.91%).** Phase 10 was pushed in commit `a732c4e`. Phase 11 is in progress.

- **58.** Learn has 11 published lessons covering checkmate, opening types and endgame strategy. Lesson admins can review drafts.
- **59.** Practice offers queen, rook and pawn endings against Stockfish. Articles cover opening choices and the three endings.
- **60.** Community supports player search, friend requests and recent activity indicators visible to friends.
- **61.** Friends can send casual challenges with eight time controls. Pending challenges expire after two minutes. Acceptance opens the same game for both players on Community.
- **62.** Accepted friends can exchange private messages with history. A messaging block prevents sends in both directions without ending the friendship. Recipients can report individual messages. Reports retain the reported text for moderation.

Next is Session 63, in-game chat with preset phrases and mute.


## Sessions 63-67 - Chat, notifications, clubs and tournaments

**67 of 115 sessions implemented (58.26%).** Phase 11 was pushed in commit `6573515`. Phase 12 is in progress.

- **63.** Online players can exchange preset phrases and mute in-game chat. Unmuting resumes new messages.
- **64.** The notification bell shows unread friend requests, challenges, private message alerts and turns. Players can open an alert or mark all as read.
- **65.** Signed-in players can create and join clubs. Members can read the roster and post. Owners can remove members and moderate posts.
- **66.** Arena tournaments pair available players while the lobby is open. Wins earn 2 points and draws earn 1. Only games finished before the deadline count.
- **67.** Swiss tournaments support 1 or 3 rounds for up to 32 players. The host starts play. A participant's open tournament page advances completed rounds. Players face different opponents. A bye earns 1 point. Ties use Buchholz, then wins.

Next is Session 68, daily chess with 1, 3 or 7 days per move.


## Sessions 68-72 - Daily Chess, Chess960, moderation and security

Phase 12 was pushed in commit `6d727b4`. Phase 13 is in progress.

- **68.** Daily Chess gives each player 1, 3 or 7 days per move. The server checks deadlines every minute.
- **69.** Local Chess960 supports 960 starting positions and variant castling.
- **70.** Moderators can review reports, warn players, restrict online play and lift bans. Offline play remains available.
- **71.** Finished live games can be flagged for regular timing or high engine agreement. Moderators run Stockfish in the browser. Flags require human review and never trigger automatic bans.
- **72.** Reviewed public table permissions, row policies, function grants and avatar storage settings. Added local configuration exclusions. Server authorization and rate limits still need a function-by-function review.

Session 73 covers rules, privacy, terms, contact and account deletion.

## Sessions 73–77 — Support, mobile play, installation, languages and search

These changes are local. Phase 13 covers Sessions 70–73. Phase 14 covers Sessions 74–80. The last verified GitHub main commit is 6d727b4 (Phase 12). Keep the Phase 13 and Phase 14 changes separate when publishing.

- **73 — Rules and support.** Draft fair play, privacy and terms pages link to Contact and Profile. Signed-in users can submit a private support or deletion request, read a reply and withdraw the request. Administrators reply through the protected database console. The migration is 202612300001_support_requests.sql. No automatic account removal is implemented. Removing an auth user can delete shared games and owned clubs. Review those dependencies and obtain approval before any irreversible action. Never delete real accounts during testing.
- **74 — Phone layout.** Compact play modes, larger touch controls, heading contrast, safe-area spacing and computer-game scroll handling improve small-screen play.
- **75 — Installable app.** Chess Master has standalone display, knight icons and an install button when the browser provides an installation prompt. The production service worker stores only the offline notice. Gameplay and sign-in require connectivity after a fresh launch.
- **76 — Language.** The header switches between English and Hindi. English is the default. The browser saves chess-language independently of account settings and orientation. Menus, common game controls, support pages and many other screens have translations. Some advanced screens, lesson content and server messages remain in English. Player content and move notation keep their original form.
- **77 — Performance and search.** The home page loads board, online, account and community screens only when needed. Home cards are real links. Public routes have English metadata in the built HTML. In-app titles and descriptions follow navigation and language selection. Personal, unrecognized and parameterized game routes receive a noindex directive in the client. Search metadata does not enforce access control.

### Sessions 78-80 | 31 December 2026

- **78.** The owner confirmed delivery and login on chess.surajpanwar586.workers.dev. Email sign-in and Google are available in production builds. Expired links offer a retry.
- **79.** The /beta checklist saves results for the current tab. External feedback and physical phone installation remain unverified.
- **80.** LAUNCH.md covers weekly checks and recovery limits. Only the support_requests migration was applied after isolated testing. Player requests require manual review and never delete accounts automatically. Keep the Session 72 function review open.
- Review draft rules and retention wording. VITE_SUPPORT_EMAIL may override the approved public fallback.
- Use five-session release batches. This supersedes earlier phase-wise release notes. Run only feature-specific tests after each session. At the end of each batch, also run full regression, build, update documentation, push to GitHub and verify Cloudflare.

The last push covered Session 80. The current batch covers Sessions 81–85. Checkpoints are 85, 90, 95, 100, 105, 110 and 115. The earlier Session 82 regression does not restart the count.

### Session 81 — Puzzle Battles

Phases 13 and 14 were published on GitHub through f45edb8. The local Git history still points at 6d727b4. Preserve the working files when syncing.

- Signed-in players can choose Puzzles → Battle, create a private link and share it with one opponent. Invitations last ten minutes. Reopen the link after signing in or to resume a match.
- Both players have the same ordered set of up to 120 puzzles. After a four-second countdown, the clock runs for three minutes. Each solved line earns a point. A wrong move advances to the next puzzle. The first third mistake ends the match for both sides. Highest score wins, with draws allowed.
- Scores refresh about once per second. The database owns the clock, checks moves against stored lines and rejects duplicate scoring. Battles are unrated. Creating a room removes rooms older than one day.
- The battle migration is installed on Supabase. The UI awaits the Session 85 release.

### Session 82 — Custom puzzles and daily archive

- In Puzzles, choose Practice, Custom rating, a theme and an inclusive range from 1 to 5000. Apply the range to start. The normal first-attempt rating rules still apply.
- Missed lists rated first-attempt mistakes for the current account. Guests can revisit their last 100 distinct practice misses in the same browser when storage is available. Solving a retry leaves the original result intact.
- Archive lists actual past daily selections, newest first, in India time. Dates without a published puzzle are omitted. Both review modes use the existing move checker without awarding rating points or daily streak credit.
- The read-only puzzle_library function is installed on Supabase. No solution moves are returned. The frontend is local for the Session 85 release.

### Review before Session 83 — 31 December 2026

Session 82 is the implementation milestone. Acceptance testing and release work are tracked separately. This review supersedes older pending notes where later checkpoints verified the same feature.

| Sessions | Evidence and remaining work |
| --- | --- |
| 1–18 | Local and published app, board, settings and computer play have regression coverage. The original private-repository note is historical. The approved GitHub repository is now public. |
| 19–20 | Six original bot portraits and names added locally. Difficulty, saved bot IDs and move logic are unchanged. Confirm the easiest and strongest opponents with real players. |
| 21–26 | Profile details now require a username on save. Sign-in and avatar updates remain independent. Check Google access for a new external account, real phone settings sync and the two profile REST tests. |
| 27–40 | Matchmaking, reconnect and spectator tests are recorded. Still verify both tabs closed at timeout, an action at expiry and live increments. Simulated move-rejection tests do not establish every live result. The material helper covers common cases only. |
| 41–50 | Keep 100 as the starting rating, confirmed by the owner. Live bullet results were recorded. Confirm rated blitz and rapid results and the queen-blunder example. |
| 51–65 | Published puzzles and lessons, social features and practice are implemented. Verify ten consecutive real puzzles, the same daily for two players, endgame practice with the real engine and live notification clearing. |
| 66–71 | Four-player Arena and three Swiss rounds were simulated. Repeat with four live accounts. Verify engine-match flagging in an approved test game. Daily deadlines, Chess960 and moderation have recorded checks. |
| 72–73 | Security review remains open. Review each function's authorization and rate limits, outstanding advisor findings, draft rules and retention language. The public guest support email was missing at the last deployment check. Set VITE_SUPPORT_EMAIL in the production build environment. |
| 74–80 | Confirm a full phone game, home screen installation, mobile data speed and a fresh email signup. Gather feedback from 10–20 testers and retest serious issues. The free workers.dev address is intentional. Recovery tested source and published content only. A complete private data and Storage backup and restore drill is outstanding. |
| 81–82 | Both database migrations are installed. The screens and subsequent local fixes await the Session 85 release. Verify two live players and retries after publication. |

GitHub main was verified at f45edb8. Local HEAD is still 6d727b4. Preserve unpublished files and ignored secrets. Do not overwrite the working tree to synchronize it.

The pre-83 backup now covers public application records and verified puzzle content. The full restore drill, Auth backup, avatar files and portable key recovery remain open. The RLS maintenance permission fix is live. See LAUNCH.md and testing.md for limits.

Session 83 is complete locally. Puzzles now includes 30-second Vision rounds and 12 Solo chess puzzles. Scores stay in this browser, separated by account and guest. All 6 focused tests passed in tests/puzzle-trainers.spec.js.

Session 84 is complete locally. Practice from the Analysis board with either color using the opening book, two classic games, a PGN move, FEN or the editor. Opening book positions start with reset move counters. Practice is temporary and leaves saved games intact. All 4 focused tests passed in tests/position-practice.spec.js. Session 85 is the next full regression and release checkpoint.

### Session 85 – More bots and a coach

- In Play Computer, choose More bots to expand the original six to 18. Four new bots prefer knights, pawns, central squares or checks. Eight use different Stockfish skill and search depth settings. The Analysis board offers all 18.
- Turn on Coach mode during a computer game or position practice. It previews legal replies on a copy of the board. It warns about mate in one and immediate losses of at least two material points after a direct recapture. Use the hint, reconsider or confirm the move. The coach does not search for longer combinations or evaluate positional compensation.
- The release includes the local username, help and bot portrait fixes. New accounts can still sign in without choosing a username. Saving profile details requires one. Starting rating stays at 100.
- The release uses GitHub main at f45edb8 as its parent. The local Git checkout still points at 6d727b4. Compare against GitHub before publishing future batches. Keep private configuration and backups outside version control.
