# Chess Website — Automated Testing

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