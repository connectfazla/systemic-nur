# Systemic Nur

A Bangla-first Systemic Nur website and membership portal. The React app and Node.js API routes use strict TypeScript on Next.js. Base UI provides buttons and text inputs. The homepage, program pages, evidence archive and news article render as server-generated HTML.

## Run locally

Use Node.js 22 or later. Run `npm ci` and `npm run dev`. Run `npm run typecheck` for a standalone type check. For the production build, run `npm run build` and `npm start`.

## Languages

Bangla is the default at the original paths. Each page has an English equivalent under `/en`. The header switch preserves the current page, query parameters, and fragment. Both versions render their own HTML language, canonical URL and alternate-language links.

## Content and navigation

The desktop and expanded mobile menus were checked on the live site on 2 December 2026. The desktop Masterclass link opens `/live`. Mobile also links to the recording at `/masterclass`. The footer and sitemap supplied the additional public content routes.

| Area | Routes |
| --- | --- |
| Main menu | `/`, `/live`, `/playbook`, `/membership`, `/consultation`, `/members` |
| Recordings | `/masterclass`, `/masterclass/readiness` |
| Footer and learning resources | `/results`, `/about`, `/news/ai-playbook-v3`, `/news`, `/free-courses` |
| Public transaction screens | `/checkout`, `/members/checkout`, `/payment/qr` |

The source content includes the V4 purchase terms, the dated V3 announcement, session rules, both consultation tiers, the five-step campaign example and the historical results with their denominators and reporting periods. Members Live dates follow the published first- and third-Wednesday schedule at 21:30 in Dhaka.

## Design references

Systemic Nur’s live color tokens supply the navy (#0D0D3A), primary orange (#FF6B35), display orange (#D9480F) and page background (#F2F2F7). Smaller orange text uses a darker shade for contrast. Noto Serif Bengali and Source Serif 4 carry the headlines. Noto Sans Bengali and DM Sans carry body copy and controls.

The header, footer and Playbook cover use the live site’s Systemic Nur wordmark in Hind Siliguri. The original browser icons are served locally from `public`.

The Mobbin review informed the use of an identifiable instructor portrait and a product demonstration alongside curriculum details. [Skillshare](https://mobbin.com/sites/sections/62f33746-d341-495d-baeb-f5f57bb4a439) · [Sana](https://mobbin.com/sites/sections/ddf89bd0-229e-4f64-8405-84186e405591)

## Admin dashboard and Playbook editions

The standalone coach panel at `/members/admin` includes a searchable member directory, session scheduling, Playbook editions and orders. Add the Google Meet URL and one unlisted YouTube replay URL per line to a session. Active members see the next meeting on their dashboard and can open published replays after a session starts.

Upload a UTF-8 Markdown file under **Playbook**. The release date determines the latest edition. Publish a new edition to retain the archive, or select an existing edition to revise its label, date or file. One verified Playbook purchase unlocks every edition, including after membership expiry.

## Membership portal

Anyone can sign up at `/members`. The API checks the account’s verified email and paid access. A ৳499 purchase adds 30 days to the later of today and the current expiry. A ৳1,990 Playbook purchase includes the same 30 days and permanent access to its workbook and guided video. Buyers can see their payments at `/members/account`. Nur can review orders, reconcile pending payments, schedule sessions, and publish files at `/members/admin`.

### Connect a Supabase project

1. Apply the SQL files in `supabase/migrations` in filename order. They create the portal tables, checkout and settlement functions, and private content bucket.
2. Enable email/password signup and email confirmation in Supabase Auth. Allow the site’s Bangla and English portal and checkout URLs as confirmation redirect destinations.
3. Copy `.env.example` to `.env.local`. Set the two public Supabase variables and the server-side service role key. Rebuild when changing the public variables.
4. After Nur signs up, add his verified Auth user UUID to `public.sn_portal_admins.user_id` using the database administrator account. His admin desk can also link reconciled historical purchases to verified buyer emails.

### Connect SSLCommerz

Set `SITE_URL` to the public HTTPS origin. Set `SSLCOMMERZ_STORE_ID` and `SSLCOMMERZ_STORE_PASSWORD` for the merchant account and choose `sandbox` or `live` for `SSLCOMMERZ_MODE`. Hosted checkout offers the payment methods enabled on that account, including bKash when available.

Checkout sends the success, failure, cancellation and IPN callback URLs to the gateway. The server verifies the order ID, amount, currency and validation reference before granting access. Flagged payments stay under review. Buyers and admins can use **Check payment status** to recover an order when the gateway notification was delayed.

### Local verification

The demo at `/members/preview` runs without credentials. For the payment database regression check, run `psql "$LOCAL_DATABASE_URL" -X -f tests/portal-payments.sql` against a local Supabase database with the migrations applied. Run `tests/portal-library.sql` the same way for the edition archive, directory permissions, and session replay checks. Both scripts roll back their test records.

Integration checks used local Supabase Auth, PostgREST and PostgreSQL with simulated gateway and storage-signing responses. They covered account creation, simultaneous checkouts, incorrect amounts, risk review, callback replay, order reconciliation, membership renewal, the question cutoff, and Playbook access after membership expiry. The local Auth instance automatically confirmed test email addresses. Merchant processing, email delivery and private file delivery need connected-service verification.

## Verification

The original public-site audit covered 16 routes per language. Chromium checks covered all 32 URLs at 320, 390, 1000, and 1440 pixels. At 390 and 1440 pixels, axe reported zero violations under the tested WCAG A and AA rules. Checks also covered internal links and fragments, image loading, English text coverage, language switching with a query and fragment, consultation tier selection, mobile menu dismissal, and form validation.

The Impeccable audit led to larger portrait captions, better mobile wordmark contrast, more compact headings, and adjustments to the workbook cover. Testing used emulated Chromium viewports.
