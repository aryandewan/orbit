# Setup

## Local development

1. **Install.** `npm install`. Docker has to be running for the database.
2. **Start the database.** `npm run db:start` starts the parts of Supabase that Orbit uses (Postgres, Auth, Storage and an inbox for test emails) and applies every file in `supabase/migrations`.
3. **Make `.env.local`.** `cp .env.example .env.local`, then:
   - `npx supabase status -o env` prints the local address and keys.
   - `openssl rand -base64 32` makes `INTEGRATION_ENCRYPTION_KEY`.
   - `openssl rand -hex 32` makes `SYNC_JOB_SECRET`.
4. **Run it.** `npm run dev:fake-meta` and open http://localhost:3000.

Confirmation and reset emails don't leave your computer: read them at http://127.0.0.1:54324.

### The pretend Meta

`npm run dev:fake-meta` starts a small server on port 4010 that answers like Meta does: a login page, a token, accounts, and pages of made-up Reels. Every setting it needs is in `tests/support/fake-meta.env`. No request leaves your computer.

### The real Meta

Fill in the `META_*` values and run `npm run dev`. Meta wants an `https` redirect URI, so use a tunnel or a deployed preview, and set `NEXT_PUBLIC_APP_URL` and `META_REDIRECT_URI` to that address. [Instagram](instagram.md) has the settings on Meta's side.

## Environment variables

Each group is checked the first time it is needed, so the app builds without secrets, and a missing Meta setup only affects the Instagram screens. An error names the variable and never prints its value. The checks are in `config/env.ts`.

| Variable | Needed | What it is |
| --- | --- | --- |
| `NEXT_PUBLIC_APP_URL` | Yes | Public address, no slash at the end. Used for links, emails, redirects and social cards. **Read at build time** |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | The Supabase project's address. Also goes into the security headers at build time |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | The publishable key. Can do very little by itself, see [security](security.md) |
| `SUPABASE_SECRET_KEY` | Yes | **Secret.** Bypasses row level security. Server only |
| `INTEGRATION_ENCRYPTION_KEY` | Yes | **Secret.** 32 random bytes, base64. Encrypts Instagram tokens and scrambles visitors' addresses |
| `SYNC_JOB_SECRET` | Yes | **Secret.** 32 characters or more. The scheduler sends it |
| `CRON_SECRET` | On Vercel | **Secret.** 32 characters or more. Vercel Cron sends it by itself |
| `META_APP_ID` | For Instagram | The Meta app's id |
| `META_APP_SECRET` | For Instagram | **Secret.** The Meta app's secret |
| `META_LOGIN_CONFIG_ID` | For Instagram | Id of the Facebook Login for Business configuration |
| `META_REDIRECT_URI` | For Instagram | `<app address>/api/integrations/instagram/callback`, exactly as in the Meta app |
| `META_GRAPH_API_VERSION` | No | `v27.0` unless set. Change it on purpose, after reading Meta's changelog |
| `META_FAKE_ORIGIN` | No | Tests only. Refuses anything but a local address |
| `SYNC_INTERVAL_MINUTES` | No | 60 unless set. 15 is the least |
| `AUTH_GOOGLE_ENABLED` | No | `true` shows the Google button. **Read at build time** |
| `NEXT_PUBLIC_CONTACT_EMAIL` | Before launch | Shown on the legal pages. **Read at build time** |

"Read at build time" means a new value needs a new build.

### Changing a secret

- **`SYNC_JOB_SECRET`, `CRON_SECRET`:** change it here and at the scheduler.
- **`META_APP_SECRET`:** change it in the Meta app and here together. Stored tokens are sent with a proof made from it, so test one sync afterwards.
- **`INTEGRATION_ENCRYPTION_KEY`:** stored tokens can't be read with a new key, so every creator has to reconnect. Tell the app so right after the switch:

  ```sql
  delete from public.instagram_credentials;
  delete from public.instagram_pending_connections;
  update public.connected_accounts
  set status = 'needs_reauth', last_error_code = 'auth', next_sync_at = null
  where status = 'active';
  ```

  Journeys and Reels stay as they are.
