# Deployment

These are the steps for Supabase and Vercel. The live Supabase project has its schema since 31 December 2026; Orbit runs at https://orbit-journeys.vercel.app since the same day.

## 1. Supabase

1. Make a project. Pick a region close to where Vercel runs the app.
2. Connect this folder to it:

   ```bash
   npx supabase login
   npx supabase link --project-ref <ref>
   ```
3. Apply the schema. `--remote` matters: without it, the command only touches the local database.

   ```bash
   npx supabase db push --remote --dry-run   # shows what would happen
   npx supabase db push --remote
   ```

   Never run `db reset` against a hosted project: it erases everything.
4. Apply the sign-in settings and the email templates. They're in `supabase/config.jsonc`; the values that are only for the live project are at the end, under `remotes`.

   ```bash
   npx supabase config diff    # shows what would change
   npx supabase config push
   ```

   **The links in emails don't work without the templates**, because Orbit handles them at `/auth/confirm`.

   On Supabase's free plan, do step 6 first. Projects made after 3 June 2026 can't change the templates while they use the built-in email sender, and the whole command fails with `entitlement_required`.
5. **Site address:** once you know it, add these under `remotes.production.auth` and push the settings again:

   ```jsonc
   "site_url": "https://<your address>",
   "additional_redirect_urls": ["https://<your address>/**"],
   ```
6. **Email sending:** connect an SMTP service under Authentication → Email → SMTP Settings. Supabase's built-in one sends 2 emails an hour, on every plan, and [only to members of your Supabase team](https://supabase.com/docs/guides/auth/auth-smtp). Nobody else can sign up with it.
7. **About the rate limits.** Supabase counts by network address, and it sees all of Orbit's visitors as one address, because the server makes the calls. With the defaults, the 31st sign-up within five minutes fails, for everyone. The settings file raises them:

   | Setting | Default, per 5 minutes | Orbit |
   | --- | --- | --- |
   | Sign-ups and emails | 30 | 300 |
   | Token refreshes and sign-ins | 150 | 3000 |
   | Token verifications | 30 | 300 |

   Orbit has [its own limits](security.md#limits) for each visitor. Supabase can also be told each visitor's address ([IP forwarding](https://supabase.com/docs/guides/auth/rate-limits/ip-forwarding)). Orbit doesn't do that yet.
8. **Google**, if you want it: set up the provider in Supabase, then set `AUTH_GOOGLE_ENABLED=true` and build again.

## 2. Vercel

1. Import the repository. No special build settings are needed. `vercel.json` runs the app in Mumbai (`bom1`), next to the database: change it if the database is somewhere else.
2. Add the variables from [setup](setup.md#environment-variables). Make new secrets for production; don't reuse the local ones.
3. Set `NEXT_PUBLIC_APP_URL` before the first build. Links, security headers and secure cookies depend on it.
4. Give preview deployments their own Supabase project, or no Supabase at all. A preview with production keys can change production data.

A sync runs for up to 5 minutes, so the plan has to allow functions that long. Vercel's free plan is meant for personal, non-commercial projects.

## 3. The scheduler

`GET /api/cron/sync` has to be called **every 15 minutes** ([why not every hour](instagram.md#the-schedule)).

**With Supabase**, on any Vercel plan. Run this once in the SQL editor. The secret goes into Supabase's vault and not into the job:

```sql
create extension if not exists pg_cron;
create extension if not exists pg_net;

select vault.create_secret('https://<your address>/api/cron/sync', 'orbit_sync_url');
select vault.create_secret('<SYNC_JOB_SECRET>', 'orbit_sync_secret');

select cron.schedule('orbit-sync', '*/15 * * * *', $$
  select net.http_get(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'orbit_sync_url'),
    headers := jsonb_build_object('Authorization',
      'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'orbit_sync_secret')),
    timeout_milliseconds := 290000
  );
$$);
```

To stop it: `select cron.unschedule('orbit-sync');`

**With Vercel**, on a paid plan: change the schedule in `vercel.json` to `*/15 * * * *` and set `CRON_SECRET`. Vercel sends it by itself. The daily entry that is there now works on every plan and stays useful as a safety net.

To check: after the first run, `select status, finished_at from public.sync_jobs order by created_at desc limit 5;`

## 4. Meta

Follow [setting up the Meta app](instagram.md#setting-up-the-meta-app) with the real address, then do the first real test with the founder's account.

## 5. Before telling anyone

- [ ] Sign up with a new email, confirm it on the same device and on another one, reset the password.
- [ ] Connect a real Instagram account. Check the covers on a public page, in a private window.
- [ ] Post a Reel in a series and see it arrive.
- [ ] Remove Orbit in Meta's settings and see Orbit ask to reconnect.
- [ ] Ask Meta to delete the data and open the confirmation address.
- [ ] Meta's approval for creators without a role on the app, or no public launch of the Instagram part.
- [ ] `NEXT_PUBLIC_CONTACT_EMAIL` is set and someone reads that inbox.
- [ ] A lawyer has read the privacy policy and the terms, and your company's name and address are in them.
- [ ] Backups are on in Supabase. The privacy policy says deleted data can stay in them for a while.
- [ ] Someone looks at `content_reports` regularly.

## Releasing later

Apply migrations before the code that needs them, and keep each one compatible with the version that is still running. To undo a release, use Vercel's rollback. Migrations aren't undone by that.

## Watching it

Logs are one JSON line per event. Worth an alert: `cron.enqueue`, `sync.run_failed`, `meta.deletion_failed`, `account.delete_failed`, `rate_limit.failed`. A few `sync.stopped` are normal.
