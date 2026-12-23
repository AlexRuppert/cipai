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
