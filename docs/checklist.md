# Implementation checklist

State on 31 December 2026.

- **Tested**: screen, server, database, access rules and errors work together, and automatic tests cover it.
- **Checked**: the same, tried in a browser by script or by hand, without a permanent test for all of it.
- **Proven**: tested, and it also worked with a real Instagram account on the live site.
- **Not proven**: built, and only tried against something pretend.

## Foundation

| | State |
| --- | --- |
| Schema, access rules, checked functions | Tested |
| Environment checks, security headers, logging | Tested |
| Shared interface parts, twelve looks | Checked |

## Accounts and onboarding

| | State |
| --- | --- |
| Sign-up, confirmation, sign-in, reset | Tested |
| Claiming an address; reserved words; two people at once | Tested |
| Google sign-in | Way out and back tested, not proven |
| Onboarding with and without Instagram | Tested |

## Instagram

| | State |
| --- | --- |
| Login address, `state`, callback, code exchange | Proven |
| Choosing between accounts, every way it can fail | Tested, not proven |
| Encrypted tokens | Tested |
| First import, paging, only Reels | Proven |
| Checks on a schedule, new Reels arriving by themselves | Proven |
| Resuming, one at a time, limits, retries | Tested, not proven |
| Edited captions, deleted Reels | Tested, not proven |
| Reconnect, disconnect, delete | Tested, not proven |
| Deauthorize and data deletion from Meta | Tested, not proven |
| Meta App Review and Business Verification | **Not started. The founder's to do** |

## Journeys

| | State |
| --- | --- |
| Finding series, episode numbers, confidence, reasons | Proven, on one account |
| Confirming, renaming, leaving out, turning down | Tested |
| Corrections that stay | Tested |
| New Reels join by themselves, unsure ones ask | Tested |
| Order, with gaps kept | Tested |
| Visibility: on my page, link only, only me | Tested |

## Pages

| | State |
| --- | --- |
| Editor: add, move, copy, hide, remove, resize, undo | Checked, logic tested |
| Drafts, two tabs at once, publishing, taking down | Tested |
| Nine blocks | Checked, schemas tested |
| Pictures: checks, limits, tidying up | Checked |
| Public page and journey pages | Tested |
| Covers from Meta | Proven |

## From visitor to creator

| | State |
| --- | --- |
| Invitation on pages, journeys and after the last episode, in twelve looks | Tested, looks checked |
| Different words for people who are signed in | Tested |
| Where a new creator came from, by email | Tested |
| The same, by Google | Tested up to Google, not proven |
| Nobody counted twice, or for inviting themselves | Tested |
| The report | Tested |

## Everything else

| | State |
| --- | --- |
| Landing page | Checked |
| Analytics | Tested |
| Settings: password, email, sessions, export, deletion | Checked, sessions and deletion tested |
| Privacy: page on or off, search engines | Tested |
| Reporting a page | Checked |
| Privacy, terms, data deletion, accessibility pages | Checked. **Need a lawyer** |
| Sitemap, robots, social cards | Checked |
| Loading, empty and error screens | Checked |
| Accessibility, 320 to 1440 pixels, less motion | Checked |
| Security review | Done, see [security](security.md) |
| Deployment | Live since 31 December 2026, with the 15-minute scheduler |
