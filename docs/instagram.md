# Instagram

Orbit uses Meta's official API through **Unified Login** (Facebook Login for Business). It reads the account's id and name, and its Reels. Nothing else.

> **What has been proven.** On 31 December 2026 the founder's account was connected on the live site. Login, code exchange, account lookup and the first import worked: 41 posts over two pages, 39 of them Reels, all with a cover and a caption. Covers load for visitors who aren't signed in. Reconnecting, disconnecting, later checks and Meta's two callbacks have only run against the pretend Meta server.

## What Orbit asks for and what it does with it

| Permission | Used for |
| --- | --- |
| `instagram_basic` | Reading the account name and its media |
| `instagram_manage_messages` | **Nothing.** Meta's configuration screen requires it for Unified Login and it can't be unticked |

Orbit has no code that touches messages. `features/integrations/instagram/graph.ts` is the only file that calls Meta, and it has five methods: the login address, the code exchange, the identity, the list of accounts and a page of media. The connect screen tells creators that Meta will mention messages and that Orbit doesn't read them.

This is **not** the older `instagram_business_basic` flow. Tutorials for that flow don't apply here.

## Setting up the Meta app

1. In the Meta app, open **Facebook Login for Business** and make a configuration for Unified Login.
   - Token type: **system-user access token**.
   - Permissions: only the two above. Untick comments, publishing and ads.
   - Token expiry: "never" means creators don't have to reconnect. With 60 days they are asked to reconnect when it runs out.
2. Add the redirect URI: `https://<your address>/api/integrations/instagram/callback`. The field is called **Redirect URL** and is part of the configuration (Use cases, Manage messaging & content on Instagram, API setup with Unified login, Configure your app). It has to match `META_REDIRECT_URI` to the letter, and has to be `https`.
3. Add the callbacks:
   - Deauthorize: `https://<your address>/api/integrations/instagram/deauthorize`
   - Data deletion: `https://<your address>/api/integrations/instagram/data-deletion`
4. Add the privacy policy (`/privacy`) and terms (`/terms`) addresses.
5. Copy the app id, app secret and configuration id into the environment. See [setup](setup.md#environment-variables).

**After setting it up:** connect an account that has a role on the Meta app from `/onboarding/instagram`. Check that the Reels arrive, that covers show on the public page, and that disconnecting works.

## Connecting, step by step

1. `/api/integrations/instagram/connect` makes a random `state`, seals it in an encrypted `httpOnly` cookie together with the user's id, and sends the creator to `https://www.facebook.com/dialog/oauth` with `client_id`, `config_id`, `redirect_uri`, `response_type=code` and `state`. There is no `scope`: the configuration holds the permissions.
2. Meta sends them back to `/api/integrations/instagram/callback` with a `code`.
3. The callback accepts it only in the same browser, for the same user, within ten minutes, and once.
4. The server exchanges the code at `https://graph.facebook.com/v27.0/oauth/access_token`.
5. It asks `/me` for the identity and `/me/assigned_instagram_accounts` for the accounts. One account connects right away. With several, the creator picks one; the token waits encrypted for 15 minutes at most.
6. It reads one Reel to prove access before saying "connected".
7. The token is encrypted and stored, and the first import begins.

Every ending has its own screen: cancelled, no professional account, permission missing, account already used by another page, expired, Meta is down.

## Importing Reels

```http
GET https://graph.facebook.com/v27.0/{account}/media
    ?fields=id,caption,media_type,media_product_type,thumbnail_url,permalink,timestamp&limit=25
Authorization: Bearer <token>
```

- Only posts with `media_product_type` = `REELS` are kept. `media_type: VIDEO` isn't enough, because other posts are videos too. If Meta leaves the field out, the sync stops and says so. It doesn't guess.
- Orbit stores the caption, the link, the cover's address and the date. It doesn't download videos or covers.
- Orbit follows the `after` cursor and never the `next` address, which contains the token.
- Captions are untrusted text. Links have to point to Instagram, covers to Meta's image hosts.

There are two kinds of check:

| | Reads | When | Why |
| --- | --- | --- | --- |
| Incremental | Newest first, until it reaches Reels it knows | Every `SYNC_INTERVAL_MINUTES` (60) | New posts |
| Full | Everything | First time, then every 24 hours | Edited captions, fresh cover addresses, deleted Reels |

Only a full pass that reached the end can decide that a Reel is gone. It then disappears from the public page and is deleted seven days later.

### Running a job

A job is a row in `sync_jobs`. A worker claims it for 90 seconds and extends that after every page. It stops after 40 seconds and leaves the rest for the next run. Progress is saved after each page, so nothing is lost when a run is cut off, and a claimed job whose worker died can be claimed again. Importing the same page twice changes nothing.

### When something goes wrong

| Meta says | Orbit does | The creator sees |
| --- | --- | --- |
| Too many requests (4, 17, 32, 341, 368, 613, 80002) | Waits as long as Meta suggests, between 5 minutes and 6 hours. Slows down by itself at 85% of the limit | "Taking a short break" |
| Token refused (102, 190) | Deletes the token, stops checking | A button to reconnect |
| Permission missing (3, 10, 200–299) | The same | What to tick when reconnecting |
| Temporary trouble (1, 2, 5xx, network) | Tries again after 30 seconds, then longer, five times. Then waits for the next scheduled check | Nothing at first, then a note |
| Something unknown | Stops this check, keeps the schedule | A note |

Public pages keep working through all of this.

## The schedule

Something has to call `GET /api/cron/sync` with `Authorization: Bearer <SYNC_JOB_SECRET>`. Each call tidies up, queues the accounts that are due, and works on them for up to 200 seconds with four workers. Two calls at the same time don't get in each other's way.

**Call it every 15 minutes.** An account is due an hour after its last check *finished*, so a scheduler that also runs hourly arrives a few seconds early each time and really checks every two hours. A call with nothing to do costs almost nothing.

[Deployment](deployment.md#3-the-scheduler) shows how to set it up. Vercel's free plan runs a schedule only once a day, so `vercel.json` has a daily run as a safety net.

## Leaving

- **Disconnect in Orbit** deletes the token at once, and any login still waiting for a choice. The creator chooses whether journeys and Reels stay.
- **Remove Orbit at Meta** calls the deauthorize address: the token goes, the page stays.
- **Ask Meta to delete the data** calls the data deletion address: everything from Instagram is erased, journeys included. Meta gets a code, and `/data-deletion/<code>` shows the state.

Both callbacks accept only requests signed with the app secret. Meta documents the format for data deletion. It doesn't document it for deauthorizing with Unified Login, so Orbit assumes it is the same. This still has to be checked with the real Meta.

Meta documents no way to revoke a Unified Login token from Orbit's side. The disconnect screen says where to remove Orbit at Meta.

## Getting approved by Meta

With **Standard Access**, only people who have a role on the Meta app can connect. That is enough for testing (add someone as an Instagram Tester). For everyone else Orbit needs:

1. **Business Verification** for the business that owns the app.
2. **Advanced Access** through App Review. Meta wants a description for each permission, a screen recording of the whole flow, and a way for the reviewer to try it on a deployed site.

Prepare for one difficult question: `instagram_manage_messages`. Meta requires it in the configuration, yet Orbit doesn't use it, and reviewers normally ask to see a permission in use. Ask Meta before submitting whether Unified Login works with Advanced Access for `instagram_basic` alone. This isn't answered in their documentation, and **it could delay the launch**.

Don't tell creators they can connect Instagram until this is done. The landing page promises it.

## Sources

[Get started](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login/get-started) · [Authentication](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login/authentication) · [Permissions](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login/permissions) · [Data deletion](https://developers.facebook.com/docs/apps/delete-data) · [Errors](https://developers.facebook.com/docs/graph-api/guides/error-handling) · [Rate limits](https://developers.facebook.com/docs/graph-api/overview/rate-limiting)
