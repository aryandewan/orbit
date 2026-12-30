# Architecture

One Next.js app (App Router) and one Supabase project (Postgres, Auth, Storage). There is no separate backend, queue or cache server. Meta's Graph API is the only outside service the server talks to.

```text
visitor ──► public page (cached) ──► get_public_profile / get_public_journey
creator ──► dashboard ──► server actions ──► checked database functions
Meta    ◄── graph.ts ◄── sync job ◄── scheduler calls /api/cron/sync
                            └──► detection ──► journeys and suggestions
```

## Where things live

| Folder | What's in it |
| --- | --- |
| `app/` | Routes. Thin: they load data and hand it to a feature |
| `features/auth`, `features/account` | Sign-up, sign-in, sessions, settings, export, deletion |
| `features/onboarding`, `features/home`, `features/shell` | First steps, the dashboard's front page, its navigation |
| `features/editor` | The page editor: store, edits, panels, preview |
| `features/profiles` | Drafts, publishing, the public page, the twelve looks |
| `features/widgets` | The registry, schemas, renderers and editors of the blocks |
| `features/integrations/instagram` | Everything about Meta. `graph.ts` is the only file that calls it |
| `features/journeys` | Journeys, corrections, ordering; `detection/` is the engine |
| `features/media` | Uploaded pictures |
| `features/analytics`, `features/reports` | Counting visits, reporting a page |
| `features/growth` | The invitation on public pages, and [where new creators come from](growth.md) |
| `features/landing`, `features/samples` | The landing page and its made-up example creator |
| `lib/` | Small shared parts: security, Supabase clients, dates, logging |
| `config/` | Environment, sync settings, security headers |
| `components/` | Buttons, dialogs, fields and other shared interface parts |
| `supabase/` | Migrations, local settings, email templates |

A feature may use another feature's exported functions. Nothing in `lib/` knows about a feature.

## Four ways to talk to the database

| Client | File | Used for |
| --- | --- | --- |
| Session | `lib/supabase/server.ts` | A signed-in creator. Row level security applies |
| Public | `lib/supabase/public.ts` | Visitors. Can only call the two public functions |
| Admin | `lib/supabase/admin.ts` | Syncing, uploads, rate limits, Meta's callbacks. Bypasses the rules, so every call names the owner |
| Proxy | `proxy.ts` | Refreshes the session cookie on `/dashboard` and `/onboarding`, and sends signed-in people on from an invitation |

There is no Supabase client in the browser. Session cookies are `httpOnly`, so scripts can't read them.

`proxy.ts` is a convenience, not a guard. Every page, action and route checks the person again through `features/auth/session.ts`, and the database checks a third time.

## Drafts and what visitors see

The editor saves to `profile_drafts` and `widgets`. Publishing copies both into one JSON document in `published_profiles`. Visitors only ever get that copy, so half-finished edits can't leak.

Journeys are the exception: their episodes are read live, so a new Reel shows up without publishing again. Visibility is checked at the moment of reading.

Each save sends the revision it started from. If another tab saved first, the database refuses and the editor says so, instead of losing someone's work.

## Rendering and caching

`cacheComponents` is on. Every page has a static shell, and parts that depend on the person or the address stream in afterwards.

Public pages are cached for a minute under a tag per creator. Publishing, changing a journey and syncing all clear the tag:

- Server Actions use `updateTag`, so the creator sees the change at once.
- Route handlers and jobs use `revalidateTag(tag, { expire: 0 })`.

If the app runs as several instances, another instance can show the old page for up to about a minute.

Private journeys never enter the cache: the database doesn't return them.

Because the page is shared, it can't know who is looking. The few words that depend on it are swapped by the browser afterwards ([how](growth.md#where-it-appears)). Don't read the session in a public page: it would stop being cached for everyone.

### Missing pages answer 200

In production, `/nobody-here` shows "There’s no page here" with status **200** and `<meta name="robots" content="noindex">`, not 404. Next sends the static shell before the database has answered, and by then the status is already out ([the guide](../node_modules/next/dist/docs/) explains it under "Status codes" in `loading.md`). Search engines respect `noindex`. Link previews are treated differently by Next and do get a 404. The dev server answers 404 as well.

A real 404 would need a database query in `proxy.ts` before every public page. That makes every visit slower to fix something visitors never notice, so it isn't done.

## Forms that work before the scripts arrive

The sign-in, sign-up and report forms are part of the static page. Two details keep typed text safe on a slow connection:

- `components/from-address.tsx` reads things like `?next=` without swapping the form out.
- `hooks/use-typed-early.ts` picks up what was typed before React started.

Don't use a copy of a form as a Suspense fallback: what was typed is lost at the swap.

## Movement

All scroll animation uses GSAP and lives in `features/landing/scroll.tsx`. It sets one number, `--p`, from 0 to 1, and CSS does the rest. Without JavaScript, or when someone asks for less motion, `--p` is 1 and everything is simply in place. Motion is used once, for reordering blocks in the editor.

## Next.js in this version

`AGENTS.md` asks to read the guides in `node_modules/next/dist/docs/` before changing routing, caching or rendering. This version differs from older ones: `proxy.ts` replaced `middleware.ts`, `params` and `searchParams` are promises, and uncached data has to sit inside `<Suspense>`.
