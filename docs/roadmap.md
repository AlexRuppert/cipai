# Roadmap: gaps between intent and implementation

This lists where the code does not yet match the [concepts](concepts.md). When a
gap is closed, remove it here and update [business logic](business-logic.md) in the
same change.

## Milestone 1: working flashcards and reviews

Add words to the library, review them and keep them under control, reliably enough
for daily use. Everything else waits.

Until this milestone is reached, do not add features or ideas to this roadmap. Only
bugs and gaps that stop flashcards or reviews from working are added, here.

Already built: adding words, sessions, ratings and rescheduling, undo, and resetting
or removing a word. See [testing spaced repetition](development.md#testing-spaced-repetition).

No known gaps are left. What remains is to use it for real and fix what does not work.

## Later

Not started before milestone 1 is reached. The order implies no priority.

### Reviews, library and dictionary

| Intended | Today | Source |
| --- | --- | --- |
| Any user can correct an AI entry. | `correctPhrase` does it, but there is no endpoint or screen. The endpoint must refuse original entries. | [phraseMaintenance.ts](../src/server/api/dictionary/phrases/phraseMaintenance.ts) |
| The owner can correct any entry, and delete AI or custom entries, through the CLI. | `correctPhrase` and `deletePhrase` do it, but the CLI has no commands for them. | [cli.ts](../cli.ts) |

### iPhone app

| Intended | Today | Source |
| --- | --- | --- |
| Pronunciation practice works in the installed app. | iOS may refuse speech recognition in home-screen apps. The app then says so and suggests the browser. | [recognition-errors.ts](../src/lib/speech/recognition-errors.ts) |

### Technical improvements

None of these blocks the product work.

- **Pre-releases:** Drizzle is pinned to `1.0.0-rc.6` until 1.0 is final. Elysia 2 is
  a release candidate; move to it once it is final.
- **Clearing the dictionary** (`clear dictionary --force`) still deletes every
  flashcard and all AI, custom and corrected entries. It is meant for a full reset.
- **Login rate limiting:** Better Auth warns when it cannot determine the client's
  address, and then counts all users together. Check the Fly logs for this
  warning; if it appears, configure the header that Fly sends.
- **Tapping a phrase** was coded to read it aloud, but never did; tapping opens the
  character card instead. The unused code is removed. Decide if it is wanted.

### Possible optimizations

Measured but not built. Take them up only if the problem shows on the iPhone.

Times are from December 2026, in Edge with the CPU slowed down four times.

- **Even lighter cards.** Scrolling through 15,000 px of the library, about 20 screens, takes about 2.3 s of
  work, half of it Svelte creating cards and a quarter styles and layout. Popups are
  created on the first tap and no longer count.
- **Statistics with a very long history.** 100,000 saved answers, many years of learning, take
  0.18 s on a desktop, mostly to read the rows. A cache could
  become wrong after undo, reset or changed time, so there is none.
- **A smaller start.** The start code is 495 kB (157 kB compressed). The largest parts are
  Svelte, Skeleton and the virtual list, which every main screen needs.

### Concept topics still to discuss

- **Well-known words at the end of a session:** one or two that are not due yet, as a
  safeguard. Doubtful, because a higher retention does this for every word.
- **Session length:** ten seconds per prompt is a guess; compare it with real use.
- **Custom entries:** should users be able to write their own entries? The app
  has no screen for this today. If so, who may correct them?
- **Dictionary quality and seeding:** which sources to use, and how good the
  definitions, examples and ranking need to be.
- **AI search:** what a good result looks like, how to handle wrong or invalid
  results, and whether each user keeps bringing their own API key.
- **Pronunciation practice:** whether it stays separate or becomes part of
  Speak reviews.
