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
| A session can be limited to chosen tags. | There is no such option. | [Review.svelte](../src/views/Review.svelte) |
| Turn skills on or off per card. | Directions have an `isActive` flag, but nothing changes it. | [schema.ts](../src/server/db/schema.ts) |
| Filter the library by tag. | The library has no tag filter. The API accepts `tagNames`, but that only limits which tags are returned on each card; it does not filter cards. | [flashcards.service.ts](../src/server/api/flashcards/flashcards.service.ts) (`all`) |
| Any user can correct an AI entry. | `correctPhrase` does it, but there is no endpoint or screen. The endpoint must refuse original entries. | [phraseMaintenance.ts](../src/server/api/dictionary/phrases/phraseMaintenance.ts) |
| The owner can correct any entry, and delete AI or custom entries, through the CLI. | `correctPhrase` and `deletePhrase` do it, but the CLI has no commands for them. | [cli.ts](../cli.ts) |
| AI entries are marked as AI. | They are saved with source `LLM`, but the interface does not show it. | [dictionaryLookup.ts](../src/lib/llm/dictionaryLookup.ts), [PhraseCard.svelte](../src/components/PhraseCard.svelte) |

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

- **Lighter library cards, if scrolling stutters.** Popup contents are built only when
  open, but every closed popup still creates its Skeleton component and state
  machine: one popover per character
  ([TextDisplay.svelte](../src/components/TextDisplay.svelte)), a menu per copy button
  ([CopyButton.svelte](../src/components/CopyButton.svelte)), up to five due-date
  popovers ([Flashcard.svelte](../src/components/Flashcard.svelte)), the tag popovers
  ([TagsPicker.svelte](../src/components/TagsPicker.svelte)) and the reset and remove
  dialogs ([ConfirmButton.svelte](../src/components/ConfirmButton.svelte)).
  - *Measured* (December 2026, desktop, `bun run ui library --test-library`):
    scrolling 30,000px in 600px steps took about 3.7 s, and 2.5 s with all of these
    replaced by plain buttons. So a third is the most to gain. The share of each
    kind of popup was not measured; do that first. To repeat: set `scrollTop` of
    `#virtual-list-viewport` in an `eval=` action, wait two frames per step and add
    up the time.
  - *Option A:* create a popup on its first tap. The tapped button is replaced at that
    moment, which can upset focus and screen readers; menus, popovers and dialogs each
    need their own handling. Character popovers load their data in `onOpenChange`,
    which a popup that starts open does not call. Start with these.
  - *Option B:* one shared popup for the list. Positioning, focus and keyboard
    handling would be ours to write instead of Skeleton's.
  - Only build it if it stays easy to maintain; discuss the drawbacks first.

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
