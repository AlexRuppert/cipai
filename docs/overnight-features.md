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
