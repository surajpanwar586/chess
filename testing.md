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