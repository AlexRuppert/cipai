# Overnight run, 24 December 2026

What was built and fixed without supervision, so that each part can be kept or removed.
Every section is one commit; `git revert <commit>` removes it. Later features may build on
earlier ones, so revert the newest first. The [concepts](concepts.md) do not list these
decisions yet: add those worth keeping.

## Features

### Filter and sort the library

**What and why.** The library and the scheduled view can show just the words you care about:
by tag, by how well they are known, by skill (for example "Listen is shaky", or "Speak is
due this week"), often forgotten ones, AI entries and words without tags. The library can
also be sorted by next review, least known, most forgotten or pinyin. Until now there was
only the text search.

**Where.** Library, the row below the search. One tap on a tag filters. "Filter" opens a
panel with everything else. The number of words follows the filter, and "Clear filters" is
next to it.

**Main files.** Rules: `src/lib/flashcard/filter.ts`. Server: `find` in
`flashcards.service.ts`. Screen: `Library.svelte`, `LibraryFilterBar.svelte`,
`LibraryFilterPanel.svelte`, `FilterChip.svelte` and `src/stores/library.ts`.

**Dependencies, migrations.** None. The unused `tagNames` parameter of the library request
is gone.

**Decisions.**

- Several tags show words with any of them. A switch next to the number changes this to all.
- A word is as well known as its weakest answer reviewed so far. New means never reviewed.
- Often forgotten means that one answer was forgotten at least twice.
- The scheduled view keeps its order by day and has no other.
- One filter for both views. View, text and filter stay while the app is open, but not after a
  restart, because an old filter would look like missing words. The order is remembered on
  the device.
- A card that no longer fits, for example after removing its tag, stays until the next load.

**Limits.** The filter needs the server, like the rest of the library. With 3,000 cards it
took about 55 ms on this computer; the unfiltered library skips that work. A text search
in the library no longer stops at 500 matches.

**Remove.** Revert the commit. Features that limit reviews to tags or practice difficult
words use `find` too, so remove those first.

## Fixes

### Review of the "ux" commit

- A tag created while adding a word was shown as chosen, but the new card did not get it.
- A review card could come back with its answer already open after a failed save.
- The end of a session could say that nothing is due although prompts were waiting.
- A card removed or changed while the library was loading came back, or showed its old state.

### Scheduling of reviews

- "Continue with the next 2 days" asked Speak and Listen of a word right after its Read
  answers had shown them. They now come the next day at the earliest.
- What is due was decided by the clock of the phone. If it was slow, a word just added was
  missing from the review. The server now sends its time along.
- If the clock of the server was set back after a review, answers could not be saved and
  the review could not be loaded until it had caught up.

A test with random ratings, delays and retention levels checks the scheduling rules.

### Review sessions, undo, reset and remove

- Undo restores exactly what was there before the answer. Until now the number of
  forgotten answers and the learning step could be wrong, above all at Thorough, and a new
  word moved to the end of the waiting ones. For this, each saved answer now keeps a
  copy of the schedule before it (migration `sticky_catseye`, one new column). Answers
  saved before the update cannot be undone.
- A word removed on another phone came back in the running session again and again, so the
  session could not be finished.
- After a reset or undo on another phone, this phone could undo or repeat the wrong
  answer. The server now notices.
- The server accepted answers for Speak and Listen while they were still locked.
- A double tap on "Show me" skipped the new word unseen, and one on "Ask me later" showed the
  next answer. The second tap is now ignored for 300 ms.
- A new word without Read took the room of six prompts instead of four in a session.

A test with random answers, undos, resets and removals checks that undo is exact and that the
schedule matches the history. To remove the exact undo, revert the commit and generate a
migration that drops the column.
