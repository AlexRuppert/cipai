# Business logic

This is a high-level description of the behavior currently implemented, not a
specification of future features. See [concepts](concepts.md) for terms and
intended behavior, the [roadmap](roadmap.md) for known gaps, and
[architecture](architecture.md) for the code and data model.

## Accounts and ownership

- Users sign in with a username and password. Public email sign-up is disabled;
  accounts are provisioned through the CLI.
- Dictionary entries are shared. Flashcards and tags belong to a user. A user
  can have only one flashcard for a given phrase, and tag names are unique per
  user.

## Dictionary

The dictionary holds characters and words/phrases with Hanzi, pinyin and
definitions. Entries may also have examples, measure words and ordered
segments; character data includes decomposition information. A phrase's
identity key combines normalized Hanzi and normalized pinyin.

Dictionary search looks for Hanzi, pinyin (including toneless forms), or
definition text. The server ranks candidates and returns up to 50 results by
default. The local dictionary is populated from generated seed files, not
automatically downloaded at search time.

AI search is a separate mode, not a fallback for dictionary search. It sends
the query from the browser to DeepSeek and maps the generated response into
dictionary-shaped entries. Entries without usable Hanzi, pinyin or definitions
are dropped, and an unusable response shows an error. AI output can be
inaccurate. An AI entry is saved
to the shared dictionary when it is added to a library if its key does not
already exist. Saved AI entries keep the source `LLM`, but the interface does
not mark them.

## Library and tags

Adding a phrase to the library finds or creates its shared dictionary entry,
then creates or reuses the user's flashcard. Existing user tags may be attached;
the picker can also create tags. Tags have a name, color and optional emoji,
and can be assigned to or removed from cards. Deleting a tag removes its card
associations. Flashcards cannot be removed through the app.

Each library card shows its directions and due dates grouped by skill: Read
(from Hanzi), Speak (from meaning) and Listen (from pinyin).

Dictionary search highlights phrases that are already in the user's library and
hides their Add button. AI results do not show this; adding such a phrase again
reuses the existing flashcard.

The library offers a text search and an upcoming/scheduled view. The
scheduled view requests cards with an active direction due within seven days.
Cards cannot be filtered by tag: the API's `tagNames` parameter only limits
which tags are returned on each card.

## Review: partially implemented

Each flashcard starts with five active FSRS directions: Hanzi to meaning,
Hanzi to pinyin, meaning to Hanzi, meaning to pinyin, and pinyin to meaning.
Directions carry independent scheduling state, and all stay active because
nothing in the app changes that flag. The review screen loads cards due within
seven days and chooses one active direction per card. After choosing a rating
(Again, Good or Easy) for every answer that shares the direction's prompt, the
user can move on. Revealing the answer first is not required.

The card always shows Hanzi first and reveals pinyin and definitions,
whichever direction was chosen. It does not yet present meaning or
pinyin/audio prompts.

**Ratings currently only appear in the browser console.** They are not sent
to the backend, recorded in the review-log table, or used to update FSRS
state. Thus the interface does not yet deliver persistent spaced repetition.
Review sessions are held in memory.

The scheduled query limits the user's due direction rows before deduplicating
cards, so it can return fewer cards than requested when several directions of a
card are due. The review screen
selects the first active direction rather than necessarily the due direction.

## Settings and speech

Character display preferences and the optional DeepSeek API key are stored in
browser local storage on that device, not in the user's server account. The
key is accessible to scripts running in that browser origin and is sent
directly to DeepSeek for AI searches.

Phrases can be read aloud with browser speech synthesis. Users can also
practice pronunciation: browser speech recognition transcribes the attempt,
and the app compares the known readings of the recognized characters with the
expected pinyin, syllable by syllable. This checks what the browser understood
rather than scoring the audio itself, and it does not affect reviews. Both
features depend on available voices and browser support.
