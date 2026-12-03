# Systemic Nur

A Bangla-first website, paid membership portal, and Playbook store. English is available under `/en`. The app uses Next.js, React, TypeScript, Supabase, and SSLCommerz.

## Features

| Area | What you can do |
| --- | --- |
| Member portal | Sign up, verify your email, recover or change your password, manage email preferences, and review your orders and membership expiry. |
| Members Live | Join the next Google Meet with an active membership, submit a question before the cutoff, and watch titled, ordered session replays. |
| AI Playbook | Download the published PDF from your library and browse any online editions the coach publishes. A Playbook purchase provides lifetime access, including after membership expires. Editions support Markdown and optional cover images. |
| Coach dashboard | Track active memberships, upcoming expirations, Playbook ownership, and paid sales. Search and filter accounts, grant or extend access, end membership, and adjust Playbook access with an audit history. |
| Content management | Schedule sessions, review submitted questions, add and reorder multiple YouTube replays, upload the downloadable Playbook PDF, and publish online editions or guided video. |
| Payments | Use hosted SSLCommerz checkout and verify orders before access is granted. The coach can reconcile pending payments and link verified historical purchases. |
| Email | Edit welcome, receipt, renewal, expiry, Playbook release, session reminder, and replay emails. Review delivery history and retry failures. Resend is the default and Manysend can be configured as the alternative. |

Membership costs ৳499 for 30 days. A ৳1,990 Playbook purchase includes lifetime Playbook access and 30 days of membership. Renewals add 30 days from the later of today or the current expiry.

## Run locally

Use Node.js 22 or later.

```sh
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The two demos use browser-local sample data and can be explored before connecting Supabase.

| Route | Opens |
| --- | --- |
| `/members/preview` | Member demo with selectable account profiles |
| `/members/admin/preview` | Coach demo |
| `/members` | Member sign-up and sign-in |
| `/members/admin` | Sign-in for the verified coach account |

Run `npm run typecheck` to check types or `npm run build` followed by `npm start` to run the production build locally.

## Production setup

See [CLAUDE.md](CLAUDE.md#pending-before-launch) for the setup and launch checklist. The production Playbook download appears after the coach uploads the final PDF under **Admin → Playbook → Publish protected content → Playbook PDF**. Online editions and the guided video can be published separately.

### Connect a Supabase project

1. Apply the SQL files in `supabase/migrations` in filename order. They create the portal tables, checkout and settlement functions, and private content bucket.
2. Enable email/password signup and email confirmation in Supabase Auth. Allow the site’s Bangla and English portal and checkout URLs as confirmation redirect destinations.
3. Copy `.env.example` to `.env.local`. Set the two public Supabase variables and the server-side service role key. Rebuild when changing the public variables.
4. After Nur signs up, add his verified Auth user UUID to `public.sn_portal_admins.user_id` using the database administrator account. His admin desk can also link reconciled historical purchases to verified buyer emails.

### Connect SSLCommerz

Set `SITE_URL` to the public HTTPS origin. Set `SSLCOMMERZ_STORE_ID` and `SSLCOMMERZ_STORE_PASSWORD` for the merchant account and choose `sandbox` or `live` for `SSLCOMMERZ_MODE`. Hosted checkout offers the payment methods enabled on that account, including bKash when available.

Checkout sends the success, failure, cancellation and IPN callback URLs to the gateway. The server verifies the order ID, amount, currency and validation reference before granting access. Flagged payments stay under review. Buyers and admins can use **Check payment status** to recover an order when the gateway notification was delayed.

### Configure portal email providers

Apply `202612030007_email_providers.sql` after migration 006. Set the server-only `PORTAL_EMAIL_ENCRYPTION_KEY` to a base64-encoded 32-byte secret (generate one with `openssl rand -base64 32`). Keep the same key across server and worker instances and retain a secure backup. If you rotate this secret, re-enter both provider keys in the coach panel.

Open **Admin → Email → Providers**. Resend is selected initially. Enter a sending API key and an address on your verified Resend domain. Saving settings makes no provider request. To rotate a provider credential, enter a replacement in its API key field. A blank field keeps the stored credential.

For Manysend, enter the sending endpoint, sender address, credential header and optional prefix from your account’s API configuration. For example, the header `Authorization` and prefix `Bearer` produce `Authorization: Bearer <key>`. Leave the prefix empty for a raw API key. Map the request body to the provider’s schema using the complete JSON string values `{{from}}`, `{{to}}`, `{{subject}}`, and `{{text}}`. Values may appear inside nested objects or arrays. Put credentials only in the API key field. Supply a public HTTPS hostname on port 443 with IPv4 DNS records and a path. Redirects, query strings and URL credentials are unsupported. Changing the destination or authentication method requires entering a key for the new configuration.

A Manysend HTTP 2xx response counts as acceptance. To require a receipt, set the success JSON field to its dot-separated path, such as `data.id`. A field without an expected value must contain a nonempty string, number, or `true`. An expected value matches the field’s scalar value as text. Select **Use this provider for portal email** and save to switch. Delivery history shows provider acceptance. Check the provider’s log before retrying a message whose outcome is unknown.

[Resend send-email reference](https://resend.com/docs/api-reference/emails/send-email)

### Schedule email sequences

The coach can edit and enable each template in **Admin → Email**. Verified accounts receive a welcome message. Settled orders generate receipts. Renewal reminders are scheduled three days before expiry, and expiry notices follow the current membership end date. Playbook releases go to lifetime owners. Session reminders are eligible within 24 hours of a session with a meeting link, and replay notices go to active members. Members can change their content and session email preference under **Account**.

Set `SITE_URL` to the public HTTPS origin and `PORTAL_EMAIL_CRON_SECRET` to a random secret. Configure a scheduler to send an HTTPS `POST` to `/api/portal/email/dispatch` every minute with the header `Authorization: Bearer <PORTAL_EMAIL_CRON_SECRET>`. Each call processes up to ten due deliveries. The worker rechecks access and preferences before sending. Definite failures are retried after five and thirty minutes. If the provider might have already accepted a message, the coach can check its log before retrying from **Delivery history**.

### Password recovery

Allow both `/members/reset-password` and `/en/members/reset-password` on your public origin in the Supabase Auth redirect allowlist. Configure a production email sender for Supabase Auth and include `{{ .ConfirmationURL }}` in its recovery email template. A member or coach can request a recovery email from sign-in or change their password in **Account**. Open the recovery link in the browser where the request started so it can complete the PKCE exchange.

### Local verification

The demo at `/members/preview` runs without credentials. For the payment database regression check, run `psql "$LOCAL_DATABASE_URL" -X -f tests/portal-payments.sql` against a local Supabase database with the migrations applied. Run `tests/portal-library.sql` the same way for the edition archive, directory permissions, and session replay checks. Run `tests/portal-email.sql` for template, queue, eligibility, preference and retry checks. Run `tests/portal-member-management.sql` for audited access changes and `tests/portal-replays.sql` for recording revisions and legacy session updates. The SQL tests roll back their fixtures.

Integration checks used local Supabase Auth, PostgREST and PostgreSQL with simulated gateway and storage-signing responses. They covered account creation, simultaneous checkouts, incorrect amounts, risk review, callback replay, order reconciliation, membership renewal, the question cutoff, and Playbook access after membership expiry. The local Auth instance automatically confirmed test email addresses. Merchant processing, email delivery and private file delivery need connected-service verification.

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

The member home puts the next session and the member’s access dates together. An expired Playbook buyer sees their library first. The coach overview puts payment review and session preparation beside the membership figures. These choices drew on lesson scheduling and subscription management screens. [Preply on Mobbin](https://mobbin.com/screens/900344ad-22ba-48b3-ac81-5513a2b24a15?utm_source=codex&utm_medium=ai-assistant&utm_source_platform=mcp) · [Wix on Mobbin](https://mobbin.com/screens/e3edaaf5-1832-4828-97cf-201b86b65c2c?utm_source=codex&utm_medium=ai-assistant&utm_source_platform=mcp)

## Verification

The original public-site audit covered 16 routes per language. Chromium checks covered all 32 URLs at 320, 390, 1000, and 1440 pixels. At 390 and 1440 pixels, axe reported zero violations under the tested WCAG A and AA rules. Checks also covered internal links and fragments, image loading, English text coverage, language switching with a query and fragment, consultation tier selection, mobile menu dismissal, and form validation.

The Impeccable audit led to larger portrait captions, better mobile wordmark contrast, more compact headings, and adjustments to the workbook cover. Testing used emulated Chromium viewports.
