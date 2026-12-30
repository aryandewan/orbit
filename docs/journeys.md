# Journeys

A journey is a series of Reels in order. Orbit finds them; the creator decides.

The engine is plain TypeScript in `features/journeys/detection`. It uses rules, not a language model: the same Reels always give the same answer, it costs nothing to run, and it can say why. It reads captions, hashtags and dates. It doesn't look at the video.

## Finding a series

1. **Names.** Collect every phrase from the title lines and every hashtag that at least three Reels share. Reach tags such as `#fyp` don't count.
2. **Numbers.** Read "Day 12", "Ep. 4", "Part 3/10", "#day12", "day twelve" and similar, in eleven kinds: Day, Week, Month, Episode, Part, Chapter, Volume, Lesson, Session, Attempt and No.
3. **Pick.** A name is a series when at least three Reels carry the same kind of number, at least 70% of the steps go up with time, and at least 60% of the Reels that use the name are numbered. A name used on lots of unrelated Reels is a topic, not a series.
4. **Without numbers,** at least three captions have to *open* with the same two or more real words.
5. **Numbers without a name** (Day 1, Day 2, Day 3, Day 4) need four Reels in almost perfect order. Orbit asks about these and never calls them certain.

## How sure Orbit is

Each Reel gets points for each signal:

| Signal | Points |
| --- | --- |
| The name opens the caption, or is in the title line | +0.55 |
| The name is in the hashtag, or almost matches | +0.40 |
| The name is somewhere in the text | +0.35 |
| It has the right kind of number | +0.20 |
| The number fits its date | +0.20 |
| The number doesn't fit its date | −0.15 |
| It counts out of the same total ("/100") | +0.10 |
| It shares another hashtag of the series | +0.15 |
| No numbers in this series, and the name opens the caption | +0.25 |

- **0.75 or more:** sure.
- **0.30 to 0.75:** Orbit asks.
- **Less:** not part of it.

No single signal is enough for "sure". Being sure takes two that agree. The reasons are stored and shown in plain words, such as "Starts with the series name, Day 12 fits the order".

The creator never sees the points. The numbers are in `match.ts` and `engine.ts`, and `tests/unit/detection-engine.test.ts` covers the cases they were tuned on. They were tuned on invented captions, so look at real accounts early and adjust.

## From suggestion to journey

A suggestion is private and has no address. The creator can change the name, leave Reels out, put unsure ones in, choose who sees it, or say it isn't a series. Until then nothing is public.

| Choice | Who can open it |
| --- | --- |
| On my page | Everyone. Orbit also puts a block on the page |
| Link only | People with the link. It isn't on the page or in the sitemap |
| Only me | Nobody else. The address looks the same as one that doesn't exist |

The address is made from the name and follows it while the journey is private. Once it has been shared it stays, so links don't break.

## After that

Every sync compares new Reels with the confirmed journeys first:

- **Sure**, and clearly closer to this journey than to any other (by at least 0.10): it joins by itself.
- **Unsure**, or two journeys are close: it waits as a question.
- Joining by itself can be switched off for one journey or for all.

What's left goes through the search for new series.

## Corrections stay

| The creator | What Orbit remembers |
| --- | --- |
| Takes a Reel out | It never comes back by itself |
| Puts one in | The engine never removes it |
| Corrects a number | Later syncs leave it alone, also when the caption changes |
| Says "not a series" | It isn't suggested again, even as it grows. It can be undone |
| Deletes a journey | The Reels stay in the library, and the series isn't suggested again |
| Hides a Reel | Visitors don't see it anywhere |

The database enforces this, so a mistake in the app can't undo a decision.

If a caption is edited on Instagram, a number that Orbit read from it follows. A number the creator corrected doesn't.

## Order

Episodes are ordered by number, then date, then Instagram's id. A Reel without a number goes after the episode that was the newest when it was posted. **Gaps stay gaps:** 1, 2, 5, 9 is shown as 1, 2, 5, 9, and Orbit never invents a number.

## What it can't do yet

- Seasons: "S2 E1" and "S1 E1" land in one journey and mix.
- Spoken or on-screen episode numbers: it only reads captions.
- Numbers written as words above twenty ("day thirty"), and series that never repeat a name.
- Other languages: a repeated name works in any language, but the words for "Day" and "Episode" are English.
