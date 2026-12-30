# Deployment

Nothing has been deployed yet. These are the steps for Supabase and Vercel.

## 1. Supabase

1. Make a project. Pick a region close to where Vercel runs the app.
2. Apply the schema:

   ```bash
   npx supabase link --project-ref <ref>
   npx supabase db push
   ```

   Don't run `db reset` against a hosted project: it erases everything.
3. **Authentication → URL configuration:** set the site URL to your address, and allow `https://<your address>/**`.
4. **Authentication → Email:** the hosted project starts with its own settings, so copy these from `supabase/config.jsonc`:
   - Confirm email: on. Secure email change (both addresses): on.
   - Minimum password length: 10. Require the current password to change it: on.
   - The three templates in `supabase/templates` (confirm sign-up, reset password, change email). **The links don't work without them**, because Orbit handles them at `/auth/confirm`.
5. **Access token expiry:** 900 seconds.
6. **Email sending:** connect your own SMTP service. Supabase's built-in one sends 2 emails an hour.
7. **Rate limits: raise them.** This one is easy to miss. Supabase counts by network address, and it sees all of Orbit's visitors as one address, because the server makes the calls. With the defaults, the 31st sign-up within five minutes fails, for everyone. Orbit has [its own limits](security.md#limits) for each visitor.

   | Setting | Default, per 5 minutes | Start with |
   | --- | --- | --- |
   | Sign-ups and emails (`rate_limit_otp`) | 30 | 300 |
   | Token refreshes and sign-ins (`rate_limit_token_refresh`) | 150 | 3000 |
   | Token verifications (`rate_limit_verify`) | 30 | 300 |

   Supabase can also be told each visitor's address ([IP forwarding](https://supabase.com/docs/guides/auth/rate-limits/ip-forwarding)). Orbit doesn't do that yet.
8. **Google**, if you want it: set up the provider in Supabase, then set `AUTH_GOOGLE_ENABLED=true` and build again.

## 2. Vercel

1. Import the repository. No special build settings are needed.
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
