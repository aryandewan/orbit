# Orbit

**Your digital world, in one place.**

Orbit gives creators one public page made of blocks they arrange themselves, and sorts the Reels they already post on Instagram into journeys people can follow from the start: Road to Radiant, 100 Days of Coding, and so on. Nobody has to publish anything twice.

- **Express.** A page at `/username` with nine kinds of block and twelve looks.
- **Document.** Connect Instagram, and Orbit finds the series in your Reels, reads the episode numbers and keeps the journey up to date.
- **Invite.** Every public page and journey ends with a quiet way to make your own, and Orbit knows which page brought whom.

## Where it stands

Everything in the [MVP scope](docs/scope.md) is built and tested. It runs at [orbit-journeys.vercel.app](https://orbit-journeys.vercel.app), with a real Instagram account connected: its Reels came in, Orbit found the series in them, and the journey is on a public page.

For now only people with a role on the Meta app can connect Instagram. Everyone else needs [Meta's approval](docs/instagram.md#getting-approved-by-meta) first.

What still hasn't been tried is in [known limitations](docs/limitations.md).

## Run it

You need Node 22.18 or newer (built and tested on 24) and Docker, for the local database.

```bash
npm install
npm run db:start              # local Supabase; applies every migration
cp .env.example .env.local    # then fill it in, see docs/setup.md
npm run dev:fake-meta         # http://localhost:3000, with a pretend Instagram
```

`npm run dev` does the same with the real Meta settings from `.env.local`. Emails from sign-up and password resets arrive at http://127.0.0.1:54324.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server |
| `npm run dev:fake-meta` | Dev server together with the pretend Meta |
| `npm run build`, `npm start` | Production build, and serving it |
| `npm run lint`, `npm run typecheck` | ESLint; route types and TypeScript |
| `npm run test:unit` | Fast tests, nothing else needed |
| `npm run test:integration` | Tests against the local database |
| `npm run test:e2e` | Whole journeys in Chrome, on a production build |
| `npm run db:start`, `db:stop`, `db:reset` | Local Supabase. `db:reset` **erases** the local database and rebuilds it |
| `npm run db:types` | Rewrites `types/database.ts` after a migration |

## Documentation

| | |
| --- | --- |
| [Scope](docs/scope.md) | What the MVP does, and what was left out on purpose |
| [Setup](docs/setup.md) | Local development and every environment variable |
| [Architecture](docs/architecture.md) | How the code is organised, rendered and cached |
| [Database](docs/database.md) | Tables, access rules, functions, migrations, retention |
| [Blocks](docs/widgets.md) | How widgets work and how to add one |
| [Instagram](docs/instagram.md) | Unified Login, the callback, syncing, Meta App Review |
| [Journeys](docs/journeys.md) | How series are found, scored and corrected |
| [From visitor to creator](docs/growth.md) | The invitation on public pages, where new creators come from, and the queries to read it |
| [Security](docs/security.md) | What protects what |
| [Testing](docs/testing.md) | What is covered and how to run it |
| [Deployment](docs/deployment.md) | Supabase, Vercel and the scheduler, step by step |
| [Dependencies](docs/dependencies.md) | What each package is for |
| [Known limitations](docs/limitations.md) | What to know before launch |
| [Checklist](docs/checklist.md) | Every requirement and its state |
