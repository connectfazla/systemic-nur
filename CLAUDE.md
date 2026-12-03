# Systemic Nur setup and handover

Systemic Nur is a bilingual Next.js site with a paid member portal, Playbook library, and coach panel. Bangla uses the root routes and English uses `/en`. The portal uses Supabase Auth, Postgres, and Storage. SSLCommerz handles checkout in BDT.

## Pending before launch

- [ ] Connect the client’s hosting and Supabase project. Apply any pending migrations from 001–012, configure Supabase Auth, and verify the coach can sign in.
- [ ] Upload the final downloadable Playbook PDF in **Admin → Playbook → Publish protected content → Playbook PDF**. The buyer’s **Download Playbook PDF** button appears in the library after publication. Verify the file downloads with a buyer account, including after membership expiry.
- [ ] Add the client’s upcoming Meet sessions and approved replays. Add Markdown editions or a guided video if the client supplies them, and carry over existing customer access if replacing a live setup.
- [ ] Connect SSLCommerz and verify checkout and settlement on a public staging URL. Connect Supabase Auth email, the portal email provider, and the dispatch scheduler. Verify recovery and portal email delivery with test inboxes.
- [ ] Confirm the submission destination for consultation and readiness forms before replacing the existing site. Verify the manual QR payment destination if it is in use.

## Start here

1. Give the client’s GitHub account access to the repository. From a checkout of `main`, open Claude Code in the repository root so it loads this file.
2. Use Node.js 22 or later. Run the commands below, then open `http://localhost:3000`.
3. Try `/members/preview` and `/members/admin/preview` for the member and coach demos. Both use sample data stored in the browser. Use `/members/admin` for the real coach panel.

```sh
npm ci
npm run dev
```

For a connected local setup, copy `.env.example` to `.env.local` and use a development Supabase project. Keep production credentials in the client’s hosting and password manager accounts.

## Set up Supabase and hosting

1. Use a client-owned Supabase project. Apply every file in [supabase/migrations](supabase/migrations) in filename order on a fresh project. For an existing project, confirm its migration history and apply only pending migrations. The current migration series is 001–012. The first migration creates the private `sn-member-content` bucket.
2. In Supabase Auth, enable email and password sign-up and require email confirmation. Set the Auth Site URL to the production HTTPS origin. Allow the routes below on the intended origin, including their `/en` equivalents. Add the local or staging versions in the corresponding test project.
   - Member sign-up redirects use `/members/portal`, `/members/question`, `/members/recordings`, `/members/library`, `/members/library/playbook`, and `/members/account`.
   - Checkout redirects use `/checkout` and `/members/checkout`.
   - Password recovery uses `/members/reset-password`. Configure Supabase Auth SMTP and keep `{{ .ConfirmationURL }}` in the recovery template. Open the latest link in the browser where it was requested.
3. On a host that runs Next.js server routes, set the environment variables below and deploy with `npm ci` and `npm run build`. A Node server can run the build with `npm start`. Set the public Supabase values before building because Next.js embeds them in the browser bundle.
4. Have the coach sign up at `/members` and verify their email. In Supabase Authentication → Users, get the verified user’s UUID. Grant the role in the SQL Editor, then sign in at `/members/admin`.

```sql
insert into public.sn_portal_admins (user_id)
select id from auth.users
where id = '<verified-coach-user-uuid>'::uuid
  and email_confirmed_at is not null
on conflict (user_id) do nothing;
```

| Variable | Value |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase Project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable key or legacy anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-side Supabase service role key |
| `SITE_URL` | Public HTTPS origin used for payment callbacks and portal email links |
| `SSLCOMMERZ_MODE` | `sandbox` during testing, then `live` with the production merchant |
| `SSLCOMMERZ_STORE_ID` and `SSLCOMMERZ_STORE_PASSWORD` | Credentials for the matching SSLCommerz environment |
| `PORTAL_EMAIL_ENCRYPTION_KEY` | Output of `openssl rand -base64 32`. Keep the same value across deployments and back it up securely so saved provider keys can still be read. |
| `PORTAL_EMAIL_CRON_SECRET` | Random secret for the scheduler. Generate one with `openssl rand -hex 32`. |

## Connect payments and email

- **SSLCommerz.** Start with a sandbox merchant on a publicly reachable HTTPS staging site. Checkout supplies the callback URLs under `/api/payments/sslcommerz/` for success, failure, cancellation, and IPN. Verify an order moves to Paid and grants access once before changing to live credentials.
- **Portal email.** In **Admin → Email → Providers**, enter the Resend API key and sender address on the verified domain. Resend is selected initially. Manysend can be selected with the client’s sending URL, authentication, and JSON request mapping. Use the provider instructions in [README.md](README.md#configure-portal-email-providers). Supabase Auth sends confirmation and recovery mail through its own SMTP settings.
- **Email scheduler.** Configure a scheduled HTTPS `POST` every minute to `/api/portal/email/dispatch`, with `Authorization: Bearer <PORTAL_EMAIL_CRON_SECRET>`. Confirm a test delivery in **Admin → Email → Delivery history** and in the test inbox. Each run processes up to ten due deliveries.

## Prepare the client’s content

- **Sessions and recordings.** Add the upcoming dates and Google Meet URLs under **Sessions**. Under **Recordings**, select a session and add the titled, unlisted YouTube replays in viewing order.
- **Playbook.** Upload the downloadable PDF under **Playbook → Publish protected content**. The latest uploaded PDF is the file buyers download. The online Markdown archive and guided video are optional. Markdown editions support optional JPEG, PNG, or WebP covers up to 1 MiB.
- **Existing customers.** If replacing an existing setup, confirm how customer accounts, paid access, and private files will carry over. Under **Orders → Link an existing purchase**, link previously reconciled purchases to the matching verified buyer email. Review member access and write a reason for manual changes under **Members**.
- **Consultation and readiness forms.** These pages validate fields locally and link to forms on `systemicnur.com`. If replacing that site, preserve the original forms at a working destination or connect a submission backend before the domain cutover. Also check the manual QR payment destination if the client uses that flow. The sitemap and canonical metadata currently use `systemicnur.com`.

## Verify before launching

```sh
npm run typecheck
npm run build
node --experimental-strip-types --test tests/portal-replays.test.mjs
```

Run each `tests/*.sql` file with `psql -X -v ON_ERROR_STOP=1 -f <file>` against a disposable Supabase database with the migrations installed. Keep production customer data out of regression tests.

On the client’s staging URL, test both languages at mobile and desktop widths. Use separate coach, ordinary member, and Playbook buyer accounts. Verify email confirmation and recovery, checkout and settlement, denial of admin access for regular members, member access changes and their history, Meet and replay access, the Playbook after membership expiry, and delivery of private files and portal emails. Once staging passes, confirm the intended production domain, live merchant, sender, and scheduled dispatch with the client.

## Claude Code working notes

- Routes and APIs live under `app/`. Portal screens are in `components/portal/`, shared copy is in `content/`, and Supabase logic and types are in `lib/server/` and `supabase/migrations/`.
- Add a new migration for a schema change and keep the TypeScript database types in sync. Preserve the server-side admin and entitlement checks.
- Ask the client before running production migrations, importing customer records, changing DNS, sending live email, or running a paid checkout. Keep secrets in the appropriate environment or provider settings fields.
