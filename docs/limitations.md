# Known limitations

## Not tested against the real thing

These work against local or pretend services only.

| What | Why | What to do |
| --- | --- | --- |
| Reconnecting and disconnecting Instagram | Only the first connection and import were done with the real Meta | Disconnect in settings, then connect again |
| Edited and deleted Reels | New Reels came in by themselves. Nothing was edited or deleted yet | Change a caption and see it arrive |
| Meta's deauthorize request | Meta doesn't document its format for Unified Login | Remove Orbit in Meta's settings and look for `meta.deauthorized` in the log |
| Which id Meta sends when someone asks for deletion | Orbit compares it with all three ids it knows. If it's a fourth one, Orbit answers "nothing found" and deletes nothing | Do one real deletion request before launch |
| Google sign-up from an invitation | Signing up with Google works on the live site. Nobody has done it there after tapping an invitation | Do it once and look at the [report](growth.md#reading-the-numbers) |
| Browsers other than Chrome, and screen readers with a person | Only automatic accessibility checks and Chrome were used | Try Safari on an iPhone first: most visitors come from Instagram |

## Before a public launch

- **Meta's approval.** Until then only people with a role on the Meta app can connect. The landing page promises it to everyone. See [getting approved](instagram.md#getting-approved-by-meta), including the open question about the message permission.
- **The legal pages** describe what the code does. They weren't written by a lawyer, and don't name a company.
- **`NEXT_PUBLIC_CONTACT_EMAIL`** has to be set, or the legal pages have no contact.

## How it behaves

**Journeys**

- Orbit reads captions, not videos. An episode number that is only said or shown isn't found.
- "S1 E1" and "S2 E1" end up in one journey.
- The words for "Day" and "Episode" are English.
- The rules were tuned on invented captions and have met one real account. There, every numbered Reel of the series was found with the right number. Captions with only "Day 3" and no series name were put forward as unsure. Expect to adjust the rules after more accounts.
- Only Reels count. Photos and carousels are skipped.

**Syncing**

- New Reels arrive within about 75 minutes with the recommended schedule. Meta offers no notice of new posts that Orbit could use here.
- A deleted Reel disappears at the next full check, within a day.
- The import screen counts Reels as they come in but can't say how many are left. Meta doesn't tell.
- 10,000 posts for each account at most.

**Public pages**

- A missing page answers 200 with `noindex`, not 404 ([why](architecture.md#missing-pages-answer-200)).
- With several running instances, a change can take about a minute to show everywhere. A shared link's preview image can lag as long.
- Reel covers load straight from Meta's servers. If one doesn't load, visitors see a drawn cover with the episode number.
- Covers come from Meta and YouTube posters from Google, so both can see the visitor's request. The privacy page says so.
- When someone changes their address, the old one is free at once. Old links stop working and someone else can take it.

**Accounts**

- A confirmation link opened on another device asks for the password instead of signing in. This is [on purpose](security.md#signing-in).
- After "sign out everywhere else", an open page elsewhere can still be read for up to 15 minutes. It can't change anything.

**Analytics**

- Days are in UTC. Numbers are kept for 400 days.
- Someone who comes back within 30 minutes counts once. Robots aren't counted as far as they can be recognised.
- These are Orbit's numbers, not Instagram's.

**Inviting new creators**

- Numbers are read with [queries](growth.md#reading-the-numbers). There is no screen for them.
- Someone who leaves and comes back later without the link isn't linked to the page that brought them.
- Google refuses sign-in inside other apps, so the Google button isn't shown in Instagram's own browser. Email works there.

**Running it**

- Reports are read in the database. There is no admin screen.
- The landing page shows screenshots of the looks. Remake them when a look changes.
- `next build` warns about a `package-lock.json` outside the project if there is one in a parent folder. It's harmless.
