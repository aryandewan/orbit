# Database

Postgres on Supabase. The schema is written by hand in `supabase/migrations`, in files that are applied in order. `types/database.ts` is generated from it.

## Tables

Every table has row level security turned on. **Owner** means the creator can read their own rows and nothing else. **Server** means no browser session can touch it.

| Table | Holds | Access |
| --- | --- | --- |
| `profiles` | The address and the onboarding step | Owner |
| `profile_settings` | Whether search engines may list the page | Owner |
| `profile_drafts` | The draft: name, words, photo, look, revision | Owner |
| `widgets` | The blocks of the draft, in order | Owner |
| `published_profiles` | The copy visitors see | Owner |
| `connected_accounts` | The Instagram account, its state and sync preferences | Owner |
| `media_items` | Imported Reels: caption, links, date. No videos | Owner |
| `sync_jobs` | Each check of Instagram and how it went | Owner |
| `journeys` | Confirmed journeys, their address and visibility | Owner |
| `journey_media` | Which Reels are in a journey, who decided it, and the episode number | Owner |
| `journey_candidates`, `journey_candidate_media` | Suggested journeys and why | Owner |
| `instagram_credentials` | Encrypted tokens | Server |
| `instagram_pending_connections` | A login that still needs a choice of account. 15 minutes | Server |
| `analytics_events` | Visits and clicks | Server |
| `invite_events` | How often Orbit's own invitation was seen and tapped | Server |
| `acquisitions` | Which page or journey a new creator came from. One row for each person | Server |
| `content_reports` | Reports about pages | Server |
| `data_deletion_requests` | A code and a state, nothing about the person | Server |
| `rate_limits`, `reserved_usernames` | What the names say | Server |

Creators can't insert, update or delete anything directly. Every change goes through a function that checks who is asking.

## Rules the database keeps by itself

- A Reel is an episode of at most one journey.
- A decision made by a creator (`decided_by = 'creator'`) is never changed by the engine. The same goes for a corrected episode number (`number_source = 'creator'`).
- One sync at a time for each Instagram account.
- One Instagram account belongs to one Orbit page.
- A Reel is stored once for each account, however often it is imported.
- Rows of different creators can't point at each other: foreign keys include `profile_id`.
- An address belongs to one person, also when two people ask at the same moment.

## Functions

| Who may call | Functions |
| --- | --- |
| Anyone | `get_public_profile`, `get_public_journey` |
| Signed-in creators, for their own things | `claim_username`, `set_onboarding_step`, `save_profile_draft`, `publish_profile`, `set_profile_live`, `update_profile_settings`, `update_sync_preferences`, `confirm_journey_candidate`, `set_candidate_dismissed`, `update_journey`, `delete_journey`, `decide_journey_media`, `correct_episode_number`, `set_media_hidden`, `get_analytics`, `my_source` |
| The server | `username_status`, `prepare_sign_up`, `connect_instagram_account`, `disconnect_instagram_account`, `enqueue_sync_job`, `enqueue_due_syncs`, `claim_sync_job`, `upsert_media_batch`, `finish_full_pass`, `apply_detection`, `record_public_event`, `list_indexable_pages`, `consume_rate_limit`, `find_accounts_for_meta_user`, `forget_pending_for_meta_user`, `record_invite_event`, `record_acquisition`, `growth_report`, `run_maintenance` |

All of them are `security definer` with an empty `search_path`, and none are open to the public role by default. The creators' functions also check that the session still exists, so signing out elsewhere stops changes at once.

## How long things stay

| What | How long |
| --- | --- |
| Account, page, journeys | Until the creator deletes them |
| Instagram token | Until disconnecting, or until Meta refuses it |
| Reels | Until "disconnect and delete", account deletion, or Meta's deletion request |
| A Reel deleted on Instagram | Hidden at the next full check, deleted 7 days later |
| Visits, and invitations seen and tapped | 400 days |
| Where a creator came from | As long as their account |
| Finished sync jobs | 30 days |
| Codes for Meta deletion requests | 1 year |
| Rate limit counters | 2 days |
| Pictures no longer on the page | Deleted after a day, when the creator next publishes |
| Addresses held by a sign-up that was never confirmed | 2 days, or until the same email signs up again |

`run_maintenance` does the time-based part, each time the scheduler calls. The privacy page says the same in plainer words: change both together.

## Changing the schema

1. Add a new file: `npx supabase migration new what_it_does`. Never edit a file that has been applied to a hosted database.
2. Enable row level security and write the grants in the same file.
3. `npm run db:reset` rebuilds the local database. **It erases local data.** To keep it, use `npx supabase migration up`.
4. `npm run db:types`, then `npm run typecheck`.
5. `npm run test:integration`.

[Deployment](deployment.md) covers applying migrations to a hosted project.
