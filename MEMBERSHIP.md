# Membership and advertising preview

Reviewed 2 January 2027. This is a development experiment. The production build exposes a free-plan explanation only. There is no recurring billing, real payment collection, ad network or live subscription.

## Plans and test terms

- Free keeps all current play, study and analysis features. In development only, Home includes one clearly labeled promotion for this site's own endgame videos. It uses no third-party scripts, cookies or targeting.
- Chess Plus is a proposed one-time ₹99 pass lasting 30 days. It hides that promotion and adds a knight fork lesson. The price is a test value pending owner approval.
- The test pass attaches to the current tab and guest or account session. Server memory holds the test record. Restarting Vite clears it. It never writes to production accounts.
- A declined or incomplete payment grants nothing. A confirmed full refund revokes access. Expiry restores Free. There are no renewal charges. The test terms require acceptance before checkout.

## Test locally

1. Run the existing development server on localhost and open Profile → Membership. Use the same tab throughout.
2. Without credentials, choose Start test checkout and simulate a decline or success. Use Refund test payment to reverse a success. Never enter card details.
3. For an actual provider sandbox test, set RAZORPAY_TEST_KEY_ID and RAZORPAY_TEST_KEY_SECRET in the local server process environment, then restart Vite. Use test credentials only. Never expose them through VITE_ variables, browser code, chat or version control.
4. Start checkout, follow the hosted Razorpay test link and use the provider's test instructions. Return to Membership and verify. The server checks the reference, link ID, currency, amount and captured payment before granting access. For a full test refund, use the test dashboard and select Verify payment status again.
5. Run node scripts/check-membership.mjs with Playwright Chromium installed. The automated check uses a simulator and mocked Razorpay responses. It does not transmit payment data.

## Hosting review

- [Cloudflare terms](https://www.cloudflare.com/terms/) restrict processing or collecting credit card information on properties receiving Free Services. Keep checkout on a payment provider's own domain. [Workers routing guidance](https://developers.cloudflare.com/workers/configuration/routing/) recommends a route or custom domain for production. Review the actual plan before commercial launch.
- [Supabase terms](https://supabase.com/terms/) assign customer-data compliance and configuration responsibilities to the customer. [Plan limits](https://supabase.com/pricing) include potential inactivity pauses on Free. Before paid launch, plan for continuity, backups and restricted server-side access. Do not store card numbers, CVVs or bank credentials.
- [GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) restrict commercial transaction sites. GitHub hosts this repository and Cloudflare serves the application. Keep billing off GitHub Pages.
- Razorpay references include [creating a link](https://razorpay.com/docs/api/payments/payment-links/create-standard/), [checking it](https://razorpay.com/docs/api/payments/payment-links/fetch-id-standard/) and [issuing refunds](https://razorpay.com/docs/payments/refunds/issue/). Provider onboarding, merchant eligibility and payment method availability still need confirmation.

## Before a paid launch

Get owner approval for price, currency, duration, tax treatment, age eligibility and commercial terms. Review applicable consumer and privacy requirements. The proposed policy would provide a full refund for duplicate payments and unresolved non-delivery. Publish the support channel, request window, processing expectations and any additional applicable rights before accepting money.

Replace the simulator with authenticated server-side orders, durable account entitlements, verified and deduplicated payment and refund events, reconciliation, receipts and audited support tools. Review any third-party advertising separately for consent and age suitability. Keep ads off game boards. Never enable live payments merely by replacing test credentials.
