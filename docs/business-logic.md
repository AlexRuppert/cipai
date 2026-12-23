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
definition text. Pinyin is searched in its [stored form](concepts.md#pinyin). The server ranks candidates and returns up to 50 results by
default. The local dictionary is populated from generated seed files, not
automatically downloaded at search time.

Entries are only changed or deleted by server code that no screen or command
uses yet. A correction replaces the definitions, example or measure word and
protects the entry from seeding. Deleting an AI or custom entry removes it, or
retires it while a flashcard or longer phrase uses it: dictionary search hides
it, and existing cards keep working. Adding it again, by its Hanzi and pinyin or
to a library, restores it. It is removed when nothing uses it anymore. Original
entries cannot be deleted. Seeding with `--update` replaces the definitions of
original entries only, unless they were corrected.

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
associations.

Each library card shows its directions and due dates grouped by skill: Read
(from Hanzi), Speak (from meaning) and Listen (from pinyin). A card that has been
reviewed also has a Reset button. After a confirmation, all its directions become new
and due now, and its review history is deleted. Every card has a Remove button, which
after a confirmation deletes the card with its schedules, history and tag
assignments. The phrase stays in the dictionary, unless it was retired and nothing
else uses it, and can be added again.

Dictionary search highlights phrases that are already in the user's library and
hides their Add button. AI results do not show this; adding such a phrase again
reuses the existing flashcard.

The library offers a text search of the user's own cards and an upcoming/scheduled view. The
scheduled view requests cards with an active direction due within seven days.
Both load 500 cards at a time, more while scrolling, and show the total. A review
session loads all due cards.
Cards cannot be filtered by tag: the API's `tagNames` parameter only limits
which tags are returned on each card.

## Review

Each flashcard starts with five active FSRS-7 directions: Hanzi to meaning,
Hanzi to pinyin, meaning to Hanzi, meaning to pinyin, and pinyin to meaning. Each
has its own schedule, which aims for the retention the user chose (93% by default). All stay active because
nothing in the app changes that flag.

A prompt (Read, Speak or Listen) is due when at least one of its answers is. A session
takes as many as fit in the chosen length, five minutes by default, assuming ten
seconds each: 30 prompts. Reviews come before new prompts, each longest due first.
A new word counts as three prompts, so a session starts at most ten. Every card gets its first prompt before any card gets its second, because
the answers of one prompt give away the next. The end screen tells how many prompts
are still due and offers another session or, if there are none, the next two days.

A word never reviewed in any direction is introduced first: the user sees the Hanzi and
chooses "Show me", which reveals the answer, or "I know this". Known words are asked at
once, others after five other steps, or at the end if fewer are left. Nothing
about the first look is saved, so it appears again if the session is left before the
first rating. Every answer rated Again, of a new or older word, comes back in the
same way, without the answers that were right.

Speak and Listen of a new word are locked, and shown as "–" in the library, until every
active Read answer has left the learning state. They then become due one day later. A
Read answer leaves that state with its first Good or Easy or, after an Again, usually
with the second Good.

Read shows Hanzi and Speak shows the definitions. Listen has a button that plays the
word; it shows pinyin instead if that is chosen in settings or the device has no
Chinese voice. The user rates (Again, Good or Easy) every active answer that shares
the prompt, including those not due yet, and then moves on. Revealing the answer
first is not required.

The server reschedules each rated direction and adds the rating to its history, all
or nothing. If saving fails, the card stays with its ratings so that they can be
sent again. An answer counts once: the server refuses it if the direction was
reviewed since the card was loaded, and the app moves on.

"Undo last answer", on the next card and on the end screen, returns to the previous step.
The server removes the last rating of each answer from the history and calculates the
schedule again from the earlier ones. Only one step can be undone, and only until the
review screen is left or another session starts. The server refuses it if the
answer has been reviewed again since then.

With the library's default weights, an answer rated for the first time comes
back after a minute for Again and about 2 days for Good (5 at Relaxed, 7 hours at
Thorough, where only the second Good ends learning). A first Easy is an override: it
is calculated as Good but waits up to 14 days. No interval is longer than 360 days. Each
rating button shows its interval, calculated by the server when the card was loaded.

## Settings and speech

Session length, retention (Relaxed, Normal or Thorough) and pinyin for Listen are stored with the account and apply on all
devices. Character display preferences and the optional DeepSeek API key are stored in
browser local storage on that device, not in the user's server account. The
key is accessible to scripts running in that browser origin and is sent
directly to DeepSeek for AI searches.

Phrases can be read aloud with browser speech synthesis. Users can also
practice pronunciation: browser speech recognition transcribes the attempt,
and the app compares the known readings of the recognized characters with the
expected pinyin, syllable by syllable. This checks what the browser understood
rather than scoring the audio itself, and it does not affect reviews. Both
features depend on available voices and browser support. If speech recognition
fails or is refused, a message explains why; in the installed app it suggests
opening Cipai in the browser.
