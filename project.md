# PROJECT.md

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