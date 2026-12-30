# Chess Master launch and weekly checks

## Every week

- Record the date, deployed GitHub commit and last successful Cloudflare build. Check request volume, errors and remaining usage against the current plan.
- In Supabase, review database size, storage, egress, active users, Auth failures and Edge Function usage. Check the latest run of each scheduled job. Review new advisor findings and investigate unexpected access or errors.
- On desktop and mobile, refresh a deep link, play a guest game and solve a puzzle. Check Google sign-in and game sync using an approved test account. Test email delivery only with consent. Never record login links or codes.
- Review beta reports. Prioritize account access, privacy, lost games and incorrect results. Record reproduction steps and retest fixes.
- Refresh the private backup after content changes and verify checksums. Keep a separate protected copy off the laptop. Never commit secrets, exports or personal data.

## Recovery

The 30 December 2026 local archive under `backups/` contains the working source, migrations, published lessons and puzzle data. All 348 entries passed checksum verification. An isolated PostgreSQL 17 restore recovered 10,000 puzzles, 3 courses and 11 lessons. The test used empty stand-ins for authentication.

This archive excludes user accounts, games, messages, avatars, credentials and hosted settings. Before irreversible changes, obtain approval and verify a separate private database backup and Storage copy. Test recovery in isolation. Never overwrite production or delete real accounts during testing.

## Next release

- The owner confirmed the live email return. Recheck both sign-in options after deployment. Set VITE_EMAIL_SIGN_IN=false and rebuild to hide email login.
- Support request privacy passed isolated tests. The live migration and grants were checked on 31 December 2026. Verify the guest contact address after deployment.
- Run the full suite and update project and testing notes at Session 82. Resolve or document the two network-dependent profile checks. Push by phase.
- After deployment, repeat the browser checks. If a release breaks play or login, check database compatibility before reverting to a known working frontend build. A frontend rollback does not undo database changes.
