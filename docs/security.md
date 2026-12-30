# Security

An independent review of the whole codebase was done before launch, on 30 December 2026. It found no way to read or change another creator's data and no exposed secret. It found seven smaller problems. Six are fixed and have tests; the seventh is a deliberate choice, explained under [Tokens and secrets](#tokens-and-secrets).

## Who can see what

- Row level security is on for every table, and visitors have no access to any table.
- Visitors get data from two database functions only. Those return published pages and journeys that are public or link-only, without account ids, tokens or drafts.
- A private journey, a missing one and a page that was taken down give the same answer.
- Creators can read their own rows and write nothing directly. Each change goes through a function that takes the owner from the session, never from the request.
- The server's own key bypasses these rules. It's used for syncing, uploads, rate limits and Meta's callbacks, and each use names the owner.

## Signing in

- Session cookies are `httpOnly`, `SameSite=Lax`, and `Secure` in production. The browser never gets a Supabase client.
- Access tokens last 15 minutes. Database changes, exports and everything about the Instagram connection also check that the session still exists.
- **Emailed links never sign in a browser that didn't ask for them.** Without that, someone could send a creator the link to their own account and have the creator connect Instagram to it. Opened elsewhere, a confirmation link asks for the password, and a reset link only changes the password. See `features/auth/email-links.ts`.
- When an unconfirmed email signs up again, the latest sign-up counts. Supabase would keep the first password.
- Changing a password needs the current one, in Orbit and at the auth server. A reset ends every session.
- Changing an email needs a link from both addresses.
- Sign-up, sign-in and reset never say whether an email has an account.
- After signing in, people are only ever sent to a path inside Orbit.

## Tokens and secrets

- Instagram tokens are encrypted with AES-256-GCM. The account's id is part of the encryption, so a token copied to another row can't be opened. Nobody signed in can read that table, not even their own row.
- Tokens go to Meta in a header, with a proof made from the app secret. They are never in an address.
- Exchanging the login code is the exception: Meta documents it as a `GET` with the app secret in the address, so Orbit sends it that way. The request goes from the server to Meta over HTTPS, and Orbit logs neither addresses nor errors that contain them. **If you add tracing (OpenTelemetry or similar), make sure it doesn't record outgoing addresses to `graph.facebook.com`.**
- Logs hold ids and codes. Never captions, emails, tokens or answers from Meta. Use `lib/log.ts`, not `console`.
- Missing settings are reported by name, without values.

## Connecting Instagram

- The `state` is random, encrypted in an `httpOnly` cookie, tied to one user, valid for ten minutes and used once.
- Callbacks from Meta must be signed with the app secret.
- Orbit asks for what Meta requires and reads Reels only. See [Instagram](instagram.md#what-orbit-asks-for-and-what-it-does-with-it) for the message permission.

## What people type, and what Instagram sends

- Nothing is ever rendered as HTML.
- Links have to be `http` or `https`, and carry `rel="nofollow ugc noopener"`.
- Players for YouTube, Vimeo and Instagram get an address rebuilt from a checked id.
- The server never fetches an address someone typed. It only calls Meta and Supabase.
- Pictures: JPEG, PNG or WebP, checked by their bytes, 3 MB at most, 250 for each account, saved under a random name in the owner's folder.

## Headers

`config/security-headers.ts` sends a content security policy, `nosniff`, no framing, a referrer policy and, on `https`, HSTS.

**The policy allows inline scripts.** Next.js puts small scripts in the page. Allowing only those would need a new code in every response, and then no page could be cached, including the ones visitors open. The policy still stops scripts, frames and requests to other sites. This is acceptable only while Orbit never renders typed HTML: if that changes, change this too.

## Limits

Counted in the database, by a keyed hash of the address or account. If the counter can't be reached, the answer is no.

| Action | Limit |
| --- | --- |
| Signing in | 10 in 10 minutes for one email from one address; 60 from one address; 40 for one email |
| Signing up | 6 an hour from one address |
| Emails to one inbox | 10 an hour in total; 5 an hour from one address |
| Checking a password | 8 in 15 minutes |
| Checking for a free address | 60 a minute |
| Uploads | 40 an hour |
| Connecting Instagram | 10 in 10 minutes |
| "Check now" | 4 an hour |
| Reports | 5 an hour |
| Download your data | 10 an hour |
| Visit counting | 120 a minute |

`x-forwarded-for` is trusted because Vercel sets it. Behind another proxy, make sure that proxy overwrites it.

## Visitors

No tracking cookie, no stored network address. A visit is counted once in 30 minutes by a keyed hash that includes the time, so visits on different days can't be linked. Creators see totals.

The invitation on public pages works the same way. Its link holds the names from the address the visitor was on and nothing about them, nothing is kept on their device, and no creator can see who joined through their page. The database looks every name up again before it writes anything: see [what it checks](growth.md#what-the-database-checks).

`/api/viewer` tells a public page who is signed in. It answers only about the person asking, is never cached, and can't be read by another site.

## Deleting

- **Account:** pictures first, then the user. Every row that belongs to it goes with it.
- **Instagram:** see [leaving](instagram.md#leaving).

## Handling a report

"Report this page" saves a row in `content_reports`. There is no admin screen: read them in the Supabase dashboard and set `status` to `reviewed`. To take a page down:

```sql
update public.published_profiles set is_live = false
where profile_id = (select id from public.profiles where username = 'the-name');
```

The owner can put it back. To prevent that, ban the user in Supabase Auth as well. The page can stay visible for about a minute.

## If a secret leaks

[Changing a secret](setup.md#changing-a-secret) has the steps for each one. For `SUPABASE_SECRET_KEY`, make a new key in Supabase, deploy it, then revoke the old one.
