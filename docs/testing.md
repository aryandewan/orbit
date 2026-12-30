# Testing

| Suite | Command | Needs | Covers |
| --- | --- | --- | --- |
| Unit | `npm run test:unit` | Nothing | The detection engine, episode numbers, ordering, blocks, links, encryption, Meta's signatures and errors, the invitation's words and links |
| Integration | `npm run test:integration` | `npm run db:start` | Access rules, sign-up, sessions, connecting, syncing, journeys, deletion, where new creators come from, against the real local database and auth server |
| End to end | `npm run test:e2e` | The database, and Google Chrome | Whole journeys in a browser on a production build |

The suites refuse to run against anything but a local Supabase. They never call the real Meta.

Before a release: `npm run lint && npm run typecheck && npm run test && npm run test:e2e`.

## End-to-end tests

`playwright.config.ts` starts `tests/support/e2e-server.ts`, which builds Orbit and serves it on port 3100, with the pretend Meta on 3101. To run the tests several times without building each time, start that server yourself:

```bash
E2E_PORT=3100 node --env-file=.env.local tests/support/e2e-server.ts
```

Playwright uses it if it's there. **It doesn't notice code changes**, so restart it after an edit.

The specs:

- `profile-only`: someone without Instagram claims an address, confirms the email, makes a page, publishes a change and takes the page down.
- `creator`: a creator connects, confirms a journey, a visitor reads it, a new Reel joins by itself, the journey goes private, and the visits show up in analytics.
- `email-links`: confirmation and reset links, in the right browser and in the wrong one.
- `growth`: a reader inside Instagram's browser signs up and carries on in another one; a visitor starts from a page; signed-in people are sent to their own things; the way back from Google; broken links and a broken counter.
- `slow-connection`: text typed before the scripts arrive is kept.

The Google test stops at Google's door. It checks what Orbit asks Google for, then makes an account through Supabase's email link, which returns to the same callback with the same kind of code. It doesn't prove Google's own settings.

## The pretend Meta

`tests/support/fake-meta-server.ts` follows Meta's documentation: login, code exchange, accounts, paging, usage headers, error codes. It can be told to have one account or several, to refuse, to run out of requests or to lose Reels. It can't prove that the real Meta behaves the same. See [what still needs a real test](limitations.md#not-tested-against-the-real-thing).

## Checked by hand

Done on 30 December 2026 with scripts that aren't part of the repository:

- Accessibility (axe, WCAG 2.2 AA) on 19 screens at two sizes, and on public pages in all twelve looks: no open issues.
- Keyboard: visible focus everywhere, a skip link, dialogs that keep and return focus.
- Widths from 320 to 1440 pixels: no sideways scrolling.
- Less motion, and no JavaScript at all, on the landing page.

Not done: a person using a screen reader, and browsers other than Chrome.
