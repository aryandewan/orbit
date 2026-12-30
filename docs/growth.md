# From visitor to creator

Every public page and journey carries a quiet invitation to make one's own. This page explains where it appears, how Orbit knows which page brought a new creator, and how to read the numbers.

## Where it appears

| Place | What visitors see | `via` |
| --- | --- | --- |
| The foot of every page | "Powered by Orbit" and "Create your own page" | `page` |
| The end of every journey | An empty place for "Your day 1" and "Start your own journey" | `journey` |
| After the last episode, in the player | One line: "Posting a series too?" | `episode` |

It always comes after the creator's own content, never between or on top of it. It wears the page's look. Creators can't turn it off, and the editor's preview shows it. Nobody needs an account to read anything.

People who are signed in see something else in the same places:

| Who | Foot | End of a journey |
| --- | --- | --- |
| Still setting up | "Finish your page" | "Finish your page" |
| Has a page, no Instagram | "Go to your page" | "Connect Instagram" |
| Has a page and Instagram | "Go to your page" | Nothing, and a small "Your journeys" link |
| On their own page | "Edit your page" | Nothing, and a small "Edit this journey" link |

Public pages are cached and the same for everyone, so they're sent with the visitor's words. Shortly before the invitation scrolls into view, the browser asks `/api/viewer` who is signed in and swaps the words. If that fails, the visitor's words stay.

## How the source travels

```text
/kavya/journey/sixty-mornings
  └─ /signup?from=kavya&via=journey&journey=sixty-mornings
       ├─ email:  saved on the server the moment the account is made
       └─ Google: /auth/callback?from=…&via=…&journey=… , then saved the same way
```

- The link holds only what was in the address already: a page's name, a journey's name and the place. Nothing about the visitor.
- Nothing is kept on the visitor's device: no cookie, no storage. The address survives a refresh, and once the account exists the source is with the account. So it doesn't matter that the email opens in another browser, or that setup takes a week.
- Someone who came from a journey skips "Where should we start?" and goes to connecting Instagram.
- Someone who is signed in and opens such a link goes on to their setup, or to Home when that's done (`proxy.ts`).

## What the database checks

`record_acquisition` trusts nothing in the link. It writes one row in `acquisitions` when all of this is true:

- The page exists and is live. A journey is only noted when it's open and belongs to that page.
- The account is less than ten minutes old and hasn't finished setup.
- It isn't the page's own creator, nor someone with the same inbox (`name+two@…`, and dots in Gmail names).
- There is no row for this person yet. The first source stays.

Anything else is left out without an error. Signing up never waits for it and never fails because of it. A source gives nobody access to anything.

The row holds ids, so it survives a changed address. If the page that brought them is deleted, the row stays without a name. If the new creator deletes their account, their row goes too.

## What is counted

| Step | Where it comes from |
| --- | --- |
| Invitation seen | `invite_events`: half of it on screen for a second |
| Invitation tapped | `invite_events` |
| Signed up | A row in `acquisitions` |
| Registered | The email was confirmed (`auth.users.email_confirmed_at`) |
| Set up | `profiles.onboarding_completed_at` |
| Connected Instagram | A row in `connected_accounts` |
| Went live | A row in `published_profiles` |

The last four are read from dates Orbit already keeps, so they can't be counted twice or disagree. Seen counts once in 30 minutes for each person and place, tapped once a minute. Robots and signed-in people don't count.

Both tables are closed to creators and visitors, and nothing from them appears in a creator's analytics. **A creator is never told who joined through their page.** The new creator can see their own source in "Download your data".

## Reading the numbers

There is no admin screen. Whoever can open the Supabase project can run these in its **SQL editor**. Dates are UTC days, both included.

Everything, for one month:

```sql
select * from growth_report('2027-01-01', '2027-01-31');
```

| Column | Meaning |
| --- | --- |
| `seen`, `tapped` | Invitations |
| `signed_up`, `registered` | Accounts made, and emails confirmed |
| `set_up`, `connected`, `went_live` | How far those people got |
| `tapped_pct` | Of those who saw it, how many tapped |
| `registered_pct` | Of those who tapped, how many registered |
| `set_up_pct` | Of those who registered, how many finished setup |

Which pages, and which journeys, bring the most new creators:

```sql
select * from growth_report('2027-01-01', '2027-01-31', 'page') limit 20;
select * from growth_report('2027-01-01', '2027-01-31', 'journey') limit 20;
```

Which place works best, which look, and day by day:

```sql
select * from growth_report('2027-01-01', '2027-01-31', 'via');
select * from growth_report('2027-01-01', '2027-01-31', 'look');
select * from growth_report('2027-01-01', '2027-01-31', 'day');
```

How many creators joined through a page, out of all of them:

```sql
select count(a.profile_id) as through_a_page, count(*) as everyone
from public.profiles p
left join public.acquisitions a on a.profile_id = p.id
where p.onboarding_completed_at is not null;
```

People are counted on the day they signed up, even if they finish setup later. So the last columns of a recent day can still grow.

## Good to know

- `connected` drops by one when someone disconnects Instagram and deletes what came from it.
- When someone deletes their account, they leave the numbers.
- Seen and tapped are kept for 400 days, like visits. A source stays as long as the account.
- Someone who taps, leaves and comes back days later by typing the address isn't linked to the page. Linking them would take something kept on their device.
- `private.mailbox` stops the simple ways of inviting yourself, not a determined person with two inboxes. There is nothing to win, so that's enough. Rewards would need more.
