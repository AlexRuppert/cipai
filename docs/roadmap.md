# Roadmap: gaps between intent and implementation

This lists where the code does not yet match the [concepts](concepts.md). When a
gap is closed, remove it here and update [business logic](business-logic.md) in the
same change.

## Milestone 1: working flashcards and reviews

Complete since 2026-12-25: adding words, sessions, ratings and rescheduling, undo, and
resetting or removing a word. See [testing spaced repetition](development.md#testing-spaced-repetition).

## Open

The order implies no priority.

### AI

The rules are in [concepts](concepts/ai.md#ai). What they describe is built.

**Ideas for later,** not planned in detail:

- **Text from a photo:** a menu or sign goes straight into the reader. iOS can already copy text from photos, so try
  that with paste first.

### Grammar

The intent is in [concepts](concepts.md#grammar). Built: the list with search and filters, the card, missing words, learning states with a suggestion, practice rounds, links from word cards and sentence explanations, AI texts that use chosen points, and practice with AI sentences from the user's words, with texts for all 173 points of the
[catalogue](grammar-catalogue.md).

**Later:** building sentences.

### Ideas for later

Not planned or decided; discuss before building.

- **Built-in HSK lists:** users can make [lists](business-logic/library.md#lists) themselves, but none comes with the app. The HSK numbers of the
  dictionary are not reliable enough for them: level 1 has 1,969 entries. The MIT-licensed
  [complete-hsk-vocabulary](https://github.com/drkameleon/complete-hsk-vocabulary) has usable ones; the sizes in its
  `wordlists/exclusive/newest` fit the syllabus of November 2025. Our dictionary lacks 65 of the words, 55 of them in the highest level.

### Not intended for now

The user decided against these for the time being. Do not suggest them; wait until the user brings them up.

- **Selecting in search:** adding several results to the library at once, with the selection that the library has.
- **Database snapshots for 30 days** on the existing volume in production, instead of five. The setting in `fly.toml` is only for new volumes.

### Technical improvements

None of these blocks the product work.

- **Pre-releases:** Drizzle is pinned to `1.0.0-rc.6` until 1.0 is final. Elysia 2 is
  a release candidate; move to it once it is final.
- **Clearing the dictionary** (`clear dictionary --force`) still deletes every
  flashcard and all AI, custom and corrected entries. It is meant for a full reset.
- **Login rate limiting:** Better Auth warns when it cannot determine the client's
  address, and then counts all users together. Check the Fly logs for this
  warning; if it appears, configure the header that Fly sends.

- **Hardening:** forbid inline scripts, because the AI key is in local storage; pin the action of the deploy
  workflow to a commit; copy the database before migrations run.
- **Tests in one process:** plain `bun test` without `--parallel` fails two tests in `tones.test.ts`, because all files then share one
  database. `verify` runs them in parallel and passes.
- **Large files:** split `flashcards.service.ts`, `Review.svelte` and `Reader.svelte` when next working on them.

### Possible optimizations

Measured but not built. Take them up only if the problem shows on the iPhone.

Times are from December 2026, in Edge with the CPU slowed down four times.

- **Even lighter cards.** Scrolling through 15,000 px of the library, about 20 screens, takes about 2.3 s of
  work, half of it Svelte creating cards and a quarter styles and layout. Popups are
  created on the first tap and no longer count.
- **Statistics with a very long history.** 100,000 saved answers, many years of learning, take
  0.18 s on a desktop, mostly to read the rows. A cache could
  become wrong after undo, reset or changed time, so there is none.
- **A smaller start.** The start code is 679 kB (217 kB compressed). The largest parts are
  Svelte, Skeleton and the virtual list, which every main screen needs.

### Concept topics still to discuss

- **Session length:** 17 seconds per prompt is a guess, raised from ten and then 15 after real use; compare it again.
- **Custom entries:** should users be able to write their own entries? The app
  has no screen for this today. If so, who may correct them?
- **Dictionary quality and seeding:** which sources to use, and how good the
  definitions, examples and ranking need to be.
- **AI features:** which action comes next; whether and where to save comparisons.
- **AI search:** what a good result looks like, and how to handle wrong or invalid results.
- **Checking spoken tones:** the limits come from synthetic voices; compare them again after real use, also which level of strictness should be the default, above all for pairs
  and neutral endings.
- **Pronunciation practice:** whether it stays separate or becomes part of
  Speak reviews.
