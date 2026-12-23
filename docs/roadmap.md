# Roadmap: gaps between intent and implementation

This lists where the code does not yet match the [concepts](concepts.md). The
order implies no priority or schedule. When a gap is closed, remove it here and
update [business logic](business-logic.md) in the same change.

## Reviews

| Intended | Today | Source |
| --- | --- | --- |
| Ratings update each direction's schedule and are kept as history. | Ratings are only logged to the browser console. | [Review.svelte](../src/views/Review.svelte) |
| The prompt matches the skill being reviewed. | The card always shows Hanzi first, even for Speak and Listen. | [ReviewCard.svelte](../src/components/ReviewCard.svelte) |
| Listen plays audio, with pinyin as a setting or fallback. | No review prompt plays audio, and there is no such setting. | [ReviewCard.svelte](../src/components/ReviewCard.svelte), [tts.ts](../src/lib/speech/tts.ts) |
| A session has due prompts, then optionally the next one to two days. | It loads everything due within seven days, with no separate continue step. | [Review.svelte](../src/views/Review.svelte) |
| The due prompt is the one reviewed. | The first active direction is used, whether or not it is due. Each card appears once, even if several skills are due. | [Review.svelte](../src/views/Review.svelte) |
| A session can be limited to chosen tags. | There is no such option. | [Review.svelte](../src/views/Review.svelte) |
| A user gets all of their own due prompts. | The query limits rows across all users before filtering by user, so other users' cards can crowd out one's own. | [flashcards.service.ts](../src/server/api/flashcards/flashcards.service.ts) (`getScheduled`) |

## Library and dictionary

| Intended | Today | Source |
| --- | --- | --- |
| Remove a flashcard and its history. | There is no endpoint or button. | [flashcards.controller.ts](../src/server/api/flashcards/flashcards.controller.ts) |
| Turn skills on or off per card. | Directions have an `isActive` flag, but nothing changes it. | [schema.ts](../src/server/db/schema.ts) |
| Filter the library by tag. | The library has no tag filter. The API accepts `tagNames`, but that only limits which tags are returned on each card; it does not filter cards. | [flashcards.service.ts](../src/server/api/flashcards/flashcards.service.ts) (`all`) |
| Any user can correct an AI entry. | There is no endpoint or screen for this. | [dictionary.controller.ts](../src/server/api/dictionary/dictionary.controller.ts) |
| The owner can correct any entry, and delete AI or custom entries, through the CLI. | The CLI can only seed or clear whole dictionaries. | [cli.ts](../cli.ts) |
| Deleting an entry in use retires it. | There is no retired state. It needs a schema change; search must skip retired entries, and adding the same key must restore them. | [schema.ts](../src/server/db/schema.ts), [phrases.service.ts](../src/server/api/dictionary/phrases/phrases.service.ts) |
| Seeding never overwrites AI, custom or corrected entries. | `seed phrases --update` replaces the definitions of any phrase with a matching key. Nothing records that an entry was corrected. | [phrases.service.ts](../src/server/api/dictionary/phrases/phrases.service.ts) (`addPhrases`) |
| AI entries are marked as AI. | They are saved with source `LLM`, but the interface does not show it. | [dictionaryLookup.ts](../src/lib/llm/dictionaryLookup.ts), [PhraseCard.svelte](../src/components/PhraseCard.svelte) |

## Known defects

### Library status is missing from search

Search results are meant to highlight phrases already in the library and hide
their Add button. This never happens: `mapDbToDtoPhrase` returns before setting
`hasFlashcards` when segments are loaded, and search always loads them. A fix
must also limit the flashcards loaded by `searchPhrases` to the current user;
otherwise one user's card would hide the Add button for everyone. See
[phrases.service.ts](../src/server/api/dictionary/phrases/phrases.service.ts).

### Deletion leaves orphaned data

The schema declares cascading deletes, but SQLite only applies them when
foreign keys are enabled, and [connection.ts](../src/server/db/connection.ts)
does not enable them. In a test on an empty in-memory database, deleting a
phrase left its flashcard, schedule, review log, tag assignment and segment
link behind. Deleting a user left their flashcards and tags. The phrase search
index was cleaned up correctly, because it uses triggers.

This affects `clear dictionary` and any future card, entry or user deletion.
A fix needs to:

- enable foreign keys on every connection, but only after migrations have run,
  because a migration that rebuilds a table could otherwise trigger cascades;
- find and clean up orphans already in existing databases, after a backup
  (`PRAGMA foreign_key_check` lists them);
- retire phrases that are in use instead of deleting them: with foreign keys
  enabled, deleting one would remove every user's flashcard for it and leave
  longer phrases with a missing part;
- make `clear dictionary` follow the same rule;
- test each kind of deletion for leftovers.

### Updating a phrase loses its segments

`PhrasesService.updatePhrase` deletes the segment links, but never executes the
insert that should replace them. It also merges definitions, so a wrong one
cannot be removed. Nothing calls this method today, but correcting entries
would. See
[phrases.service.ts](../src/server/api/dictionary/phrases/phrases.service.ts)
and [phrasesConflict.ts](../src/server/api/dictionary/phrases/phrasesConflict.ts).

## Next session

Status on 2026-12-23: the concepts for audience, reviews, library control and
shared entries are agreed and recorded in [concepts](concepts.md). No code has
been changed yet.

### 1. Choose where to continue

Either plan the data foundation below, or first finish the remaining concept
topics.

### 2. Data foundation (proposed first implementation step)

Card removal, entry deletion and corrections all depend on this:

1. Enable foreign keys after migrations, and clean up existing orphans after a
   backup.
2. Store whether an entry is retired and whether it was corrected. Make search,
   adding and seeding respect both.
3. Fix `updatePhrase` so it keeps segments and can remove a definition.
4. Add tests for deleting entries (in use and not in use), flashcards, tags and
   users, checking for leftovers each time.

Until step 2 is done, avoid `seed phrases --update`: it overwrites AI entries.
The proposed step after this is saving review ratings.

### 3. Concept topics still to discuss

- **Custom entries:** should users be able to write their own entries? The app
  has no screen for this today. If so, who may correct them?
- **Dictionary quality and seeding:** which sources to use, and how good the
  definitions, examples and ranking need to be.
- **AI search:** what a good result looks like, how to handle wrong or invalid
  results, and whether each user keeps bringing their own API key.
- **Pronunciation practice:** whether it stays separate or becomes part of
  Speak reviews.
