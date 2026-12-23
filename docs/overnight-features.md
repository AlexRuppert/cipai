# Overnight run, 24 December 2026

What was built and fixed without supervision, so that each part can be kept or removed.
Every section is one commit; `git revert <commit>` removes it. Later features may build on
earlier ones, so revert the newest first. The [concepts](concepts.md) do not list these
decisions yet: add those worth keeping.

## Features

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
