# Chess Master

A React and Vite chess site with local Stockfish play, online games, analysis, puzzles, lessons, clubs and tournaments. Supabase manages account and game data. Cloudflare Workers serves the app and Durable Object rooms.

## Local development

Use Node 22.18 or later and run `npm ci`. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY for the intended project in an ignored .env.local file. Use a disposable project for integration work. Never expose service credentials through VITE_ variables. VITE_SUPPORT_EMAIL overrides the public support address.

Run `npm run dev` and open the displayed URL. Play includes the clock under /play/clock. Contact and Beta provide email links without sending anything automatically.

## Verification

- Install Playwright Chromium with `npx playwright install chromium`. Run `npm run test:e2e` for the main browser suite. It owns port 5297 and a separate Vite cache, leaving the editor's server on port 5173 alone. Profile checks require reachable Supabase REST. The update-permission check uses mutually exclusive filters.
- Run `node scripts/check-clock.mjs` for the standalone clock. Additional feature checks are recorded in [testing.md](testing.md).
- With PostgreSQL 17 binaries on PATH, run `node scripts/check-schema.mjs --inventory` to replay migrations and test clock cleanup in a temporary database. Auth, Storage, Realtime and the scheduler are simulated. [Schema inventory](scripts/schema-inventory.sql) compares column types, nullability, routine signatures, policy names and published tables. It cannot certify matching function bodies, grants or policy expressions.
- Run `npm run build` and `npx wrangler deploy --dry-run` before release. Keep private exports, keys, .env files and test artifacts out of Git.

See [launch and recovery](LAUNCH.md), [mobile preview](MOBILE.md), [membership preview](MEMBERSHIP.md) and [credits](public/CREDITS.md).
