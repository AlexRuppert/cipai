# Architecture

## Runtime shape

Cipai is a client-rendered Svelte 5 / TypeScript SPA built with Vite,
`svelte-spa-router`, Tailwind CSS and Skeleton UI. It is not a SvelteKit app.
The [route table](../src/routes.ts) maps search, library, review, characters, grammar, tags, lists,
statistics, settings and login views. The Vite configuration also enables PWA support.

The Bun server ([entry point](../src/server.ts)) checks the configuration, runs
migrations and opens the port. The HTTP app itself, defined in
[app.ts](../src/server/app.ts), serves the built UI and mounts Better Auth and
Elysia API controllers under `/api`; tests use it without opening a port. During development,
Vite proxies `/api` to the backend port. Frontend API clients use Elysia Eden
types derived from the server and call the current origin; characters are kept
in memory for five minutes.

```text
Browser: Svelte views -> src/lib/api -> /api -> Elysia controllers/services
                     -> DeepSeek API (AI only)                 |
                                                       Drizzle -> SQLite
```

See [concepts](concepts.md) for terms and product intent,
[business logic](business-logic.md) for user-facing flows and current
limitations, the [roadmap](roadmap.md) for known gaps, and the [technical guide](technical-guide.md) for implementation
and validation instructions.

## Where to start

| Area | Source |
| --- | --- |
| UI routes and views | [src/routes.ts](../src/routes.ts), [src/views](../src/views) |
| Reusable UI | [src/components](../src/components) |
| Keys | [rules, and which button has a key](../src/lib/shortcuts.ts), [pressing and showing them](../src/components/Hotkeys.svelte), [arrows in lists](../src/lib/list-keys.ts) |
| API clients and browser state | [src/lib/api](../src/lib/api), [src/stores](../src/stores), [ways to other screens](../src/stores/links.ts) |
| Search and dictionary | [searchDictionary.ts](../src/views/searchDictionary.ts), [entries, or the words of a sentence](../src/lib/search/dictionary-search.ts), [what is shown](../src/stores/search.svelte.ts), [dictionary service](../src/server/api/dictionary/phrases/phrases.service.ts), [dictionary helpers](../src/lib/dictionary) |
| Order of meanings, what folds out | [rules](../src/lib/dictionary/meanings.ts), [on cards](../src/components/Meanings.svelte) |
| HSK levels | [official and estimated](../src/lib/dictionary/hsk.ts), [chips of both filters](../src/components/HskFilter.svelte), [where they come from](dictionary-data.md) |
| Correcting entries | [what may change](../src/lib/dictionary/entry-content.ts), [form](../src/components/CorrectionDialog.svelte), [showing it everywhere](../src/lib/dictionary/corrections.ts), [server](../src/server/api/dictionary/phrases/phraseMaintenance.ts), [CLI](../src/server/admin/entries.ts) |
| Drawn characters | [strokes](../src/lib/drawing/strokes.ts), [image](../src/lib/drawing/to-image.ts), [asking](../src/stores/drawings.ts), [parser](../src/lib/llm/parseDrawing.ts), [sheet](../src/components/DrawCharacterSheet.svelte), [pad](../src/components/DrawingPad.svelte) |
| AI lookup | [DeepSeek request](../src/lib/llm/deepseek.ts), [state of all single questions to AI](../src/stores/ai-answers.ts), [lookup mapping](../src/lib/llm/dictionaryLookup.ts), [explain](../src/lib/llm/explainWord.ts), [compare](../src/lib/llm/compareWords.ts), [memory aid for a word](../src/stores/memory-aids.ts), [memory aid and word family of a character](../src/stores/character-aids.ts), [prompt](../llm/system-prompts/lookup-dictionary.md) |
| Library and review | [cards](../src/server/api/flashcards/flashcards.service.ts), [which ones to show](../src/server/api/flashcards/library.service.ts), [answers, undo, reset and skills](../src/server/api/flashcards/review.service.ts), [words marked as known](../src/server/api/flashcards/known-words.service.ts), [FSRS service](../src/server/api/fsrs/fsrs.service.ts), [review view](../src/views/Review.svelte), [one step of it](../src/components/ReviewStep.svelte) |
| Answers not saved yet | [unsent answers](../src/lib/flashcard/unsent-answers.ts), [cards for a session without a connection](../src/lib/flashcard/offline-cards.ts), [flashcards client](../src/lib/api/flashcards.ts), [sign in the footer and sending](../src/components/OfflineSign.svelte) |
| Limited sessions and practice | [session plan](../src/lib/flashcard/session-plan.ts), [practice](../src/lib/flashcard/practice.ts), [practice service](../src/server/api/flashcards/practice.service.ts), [end of a session](../src/lib/flashcard/next-steps.ts) |
| Getting to know new words | [tries](../src/lib/flashcard/introduction.ts), [their order](../src/lib/flashcard/session.ts), [choice of wrong answers](../src/server/api/flashcards/introduction.service.ts), [first look](../src/components/NewCharacters.svelte), [question](../src/components/WordTry.svelte), [matching](../src/lib/flashcard/match-pairs.ts) |
| AI exercises (mixed practice) | [words and formats of a round](../src/lib/mixed-practice), [choices before it](../src/components/MixedWishes.svelte), [pinyin and tones](../src/stores/practice-display.ts), [choice of words](../src/server/api/flashcards/mixed-practice.service.ts), [request and parser](../src/lib/llm/parseMixedPractice.ts), [asking and saving on the device](../src/stores/mixed-practice.ts), [saved sentences to hear](../src/lib/mixed-practice/saved-sentences.ts), [view](../src/views/MixedPractice.svelte) |
| Notes on cards | [rules](../src/lib/flashcard/notes.ts), [showing changes everywhere](../src/stores/notes.ts), [form](../src/components/NoteDialog.svelte), `FlashcardsService.saveNote` |
| Library filters and order | [filter rules](../src/lib/flashcard/filter.ts), used by `LibraryService.find`; [library view](../src/views/Library.svelte), [its state and what it keeps](../src/stores/library.ts), [scroll position](../src/lib/row-place.ts) |
| Selecting many | [rules](../src/lib/selection.ts), [row above a list](../src/components/SelectionHeader.svelte), [buttons below it](../src/components/SelectionBar.svelte); in the library [what they open](../src/components/LibrarySelection.svelte), [bulk service](../src/server/api/flashcards/bulk.service.ts) |
| Statistics | [calculation](../src/lib/statistics/statistics.ts), [days in a time zone](../src/lib/statistics/days.ts), [service](../src/server/api/statistics/statistics.service.ts), [charts](../src/lib/charts/options.ts), [view](../src/views/Statistics.svelte) |
| Motivation | [end of a session](../src/lib/flashcard/highlights.ts), [milestones](../src/lib/statistics/progress.ts), [service](../src/server/api/statistics/progress.service.ts), [in the statistics](../src/components/Achievements.svelte) |
| Reader for texts | [word splitting and counting](../src/lib/reader), [reader service](../src/server/api/reader/reader.service.ts), [saved texts](../src/server/api/reader/reader-texts.service.ts), [reader view](../src/views/Reader.svelte), [the open text](../src/components/ReaderPage.svelte) and [what the user knows of it](../src/lib/reader/loaded-text.svelte.ts) |
| Texts by AI | [choices](../src/lib/reader/text-wishes.ts), [words for the request](../src/server/api/reader/reader-material.service.ts), [request and parser](../src/lib/llm/parseWrittenText.ts), [writing and saving](../src/stores/written-text.ts), [form](../src/components/WriteTextForm.svelte), [its choice of grammar](../src/components/GrammarForText.svelte), [suggested points](../src/lib/grammar/suggest-for-text.ts) |
| Sentences explained by AI | [parser](../src/lib/llm/parseSentence.ts), [words in the parts of AI](../src/lib/reader/sentence-parts.ts), [asking and saving](../src/stores/text-help.ts), [on the screen](../src/components/ReaderSentence.svelte), saved by `ReaderTextsService`; for examples of entries [the store](../src/stores/example-explanations.ts), [on the card](../src/components/ExampleTranslation.svelte), saved by `PhraseMaintenance` |
| Help for a whole text | [kinds of help](../src/lib/reader/text-help.ts), [shared prompt](../llm/system-prompts/text-help.md), [parser](../src/lib/llm/parseTextHelp.ts), [asking and saving](../src/stores/text-help.ts), [where it belongs in the text](../src/lib/reader/helped-text.ts), [sentences](../src/lib/reader/sentences.ts), [grammar marks](../src/lib/grammar/marked-places.ts), [small marks](../src/lib/reader/marks.ts), [order of the words](../src/lib/reader/words-to-prepare.ts), [their list](../src/components/ReaderWords.svelte) with [the grammar](../src/components/ReaderGrammar.svelte), [in the details of a word](../src/components/WordInText.svelte) |
| Hearing a text | [parts and steps](../src/lib/reader/playback.ts), [player](../src/lib/speech/text-player.svelte.ts), [its controls](../src/components/PlayerBar.svelte), [voice](../src/lib/speech/tts.ts) |
| Voices | [only entrance, chooses the voice](../src/lib/speech/tts.ts), [natural voice](../src/lib/speech/natural) with [its readings](../src/lib/speech/natural/signs.ts), [download and state](../src/stores/natural-voice.ts), [choices of the device](../src/stores/voice-settings.ts), [in the settings](../src/components/VoiceSettings.svelte) with [hearing and choosing them](../src/components/VoiceChoice.svelte) |
| Grammar | [catalogue and texts](../src/assets/data/grammar), [reading them](../src/lib/grammar/grammar.ts), [entries of their words](../src/lib/grammar/grammar-words.svelte.ts), [which points have a text or are about a word](../src/lib/grammar/catalogue.ts), [links on word cards](../src/components/GrammarLinks.svelte), [sheet over other screens](../src/components/GrammarSheet.svelte), [list](../src/views/Grammar.svelte), [point](../src/views/GrammarPoint.svelte), [search](../src/lib/grammar/search.ts), [learning states](../src/lib/grammar/states.ts), [their store](../src/stores/grammar.ts), [practice screen](../src/views/GrammarPractice.svelte), [its questions](../src/lib/grammar/practice.ts), [its results](../src/lib/grammar/results.ts), sentences by AI: [request and parser](../src/lib/llm/parseGrammarSentences.ts), [store](../src/stores/grammar-sentences.ts), [on a point](../src/components/GrammarOwnSentences.svelte), [service](../src/server/api/grammar/grammar-sentences.service.ts); [service](../src/server/api/grammar/grammar.service.ts), [checking the texts](../scripts/grammar.ts) |
| Measure words | [words, nouns and what is right too](../src/lib/measure-words/measure-words.ts), [questions of a round](../src/lib/measure-words/round.ts), [progress](../src/stores/measure-words.ts), [view](../src/views/MeasureWordTrainer.svelte), [question](../src/components/MeasureWordQuestion.svelte) |
| Characters | [rules for the overview, training, lookalikes and the hint](../src/lib/characters), [service](../src/server/api/characters/characters.service.ts), [overview](../src/views/Characters.svelte), [training](../src/views/CharacterTrainer.svelte), [what parts hint at](../src/lib/characters/roles.ts), [common parts](../src/lib/characters/meaning-parts.ts), [their training](../src/views/PartTrainer.svelte), [hint](../src/components/OtherReadings.svelte) |
| Suggested words, words with a character | [rules](../src/lib/suggestions), [service](../src/server/api/suggestions/suggestions.service.ts), [on the screens](../src/components/Suggestions.svelte), [in the character card](../src/components/CharacterWords.svelte) |
| Import and export | [lists, Anki format, backup format, saving files](../src/lib/transfer), [export service](../src/server/api/flashcards/export.service.ts), [loading a backup](../src/server/api/flashcards/import.service.ts), [import view](../src/views/ImportWords.svelte) |
| Tone training | [spoken tones](../src/lib/tones/tones.ts), [rounds and progress](../src/lib/tones/training.ts), [choices shared with characters](../src/lib/training/choices.ts), [pitch of a recording](../src/lib/tones/pitch.ts), [verdict and its limits](../src/lib/tones/judge-tones.ts), [microphone](../src/lib/speech/recorder.ts), [progress](../src/stores/tones.ts), [service](../src/server/api/tones/tones.service.ts), [view](../src/views/ToneTrainer.svelte) |
| Practicing a text | [questions](../src/lib/reader/after-reading.ts), [round](../src/components/TextRound.svelte) |
| Listening training | [pairs of sounds](../src/lib/listening/contrasts.ts), [numbers](../src/lib/listening/numbers.ts), [which digits were wrong](../src/lib/listening/compare-number.ts), [spoken numbers](../src/lib/listening/read-spoken-number.ts) and [sounds](../src/lib/listening/judge-sound.ts), [its voice](../src/stores/listening-voice.ts), [questions of a round](../src/lib/listening/round.ts), [rounds shared with tones](../src/lib/training/rounds.ts), [progress](../src/stores/listening.ts), [service](../src/server/api/listening/listening.service.ts), [view](../src/views/Listening.svelte) |
| Round for walking | [kinds and order of the words](../src/lib/walking/words.ts), [service](../src/server/api/walking/walking.service.ts) for words and texts, [signs for English](../src/lib/speech/english), [what is heard for each](../src/lib/walking/items.ts), [creating it ahead](../src/lib/walking/round-sounds.ts), [playing while locked](../src/lib/walking/round-player.ts), [state of a round](../src/lib/walking/walk-round.svelte.ts), [choices and marked words](../src/stores/walking.ts), [view](../src/views/Walking.svelte), [choice of a text](../src/components/WalkingTextPicker.svelte), [summary](../src/components/WalkingSummary.svelte) |
| Training results in the account | [items](../src/lib/training/items.ts), [device and account](../src/lib/training/sync.ts), [loading all](../src/stores/training.ts), [service](../src/server/api/training/training.service.ts) |
| Mix-ups | [state of a pair and what to offer](../src/lib/mix-ups/mix-ups.ts), [remembering a choice](../src/stores/mix-ups.ts), [which choice an answer was](../src/lib/flashcard/introduction.ts), `TrainingService.mixUps`, [view](../src/views/MixUps.svelte), [questions of a round](../src/lib/mix-ups/untangle.ts), [round](../src/views/Untangle.svelte) |
| Tags | [tags controller](../src/server/api/tags/tags.controller.ts), [tags service](../src/server/api/tags/tags.service.ts), [on a card](../src/components/CardTags.svelte), [form to change them](../src/components/TagsPicker.svelte) |
| Tags | [all tags of the user](../src/stores/tags.ts), [screen](../src/views/Tags.svelte), [service](../src/server/api/tags/tags.service.ts) |
| Tags by AI | [rules for one and many words](../src/lib/tags/tagging.ts), [request and parser](../src/lib/llm/parseTagging.ts), [one word](../src/stores/tag-suggestions.ts), [many words](../src/stores/bulk-tagging.ts), [dialog](../src/components/BulkTagging.svelte) |
| Word lists | [matching and names](../src/lib/word-lists/word-lists.ts), [ready-made lists](../src/lib/word-lists/hsk-lists.ts), [service](../src/server/api/word-lists/word-lists.service.ts), [store](../src/stores/word-lists.ts), [all lists](../src/views/WordLists.svelte), [one list](../src/views/WordList.svelte), [tabs shared with the import](../src/components/ListedWords.svelte), [lookup by AI](../src/stores/list-lookup.ts) |
| Words for a situation | [entries for missing words](../src/lib/word-lists/suggested-words.ts), [request and parser](../src/lib/llm/parseSuggestedWords.ts), [asking and saving](../src/stores/suggested-words.ts), [view](../src/views/SuggestWords.svelte) |
| Missions | [turns, saved missions, what was misheard](../src/lib/missions/mission.ts), [requests and parsers](../src/lib/llm/parseMissions.ts), [asking and saving on the device](../src/stores/missions.ts), [microphone](../src/lib/speech/listen.ts), [goals](../src/views/MissionStart.svelte), [the mission](../src/views/Mission.svelte), [its role-play](../src/components/MissionTalk.svelte) |
| Authentication | [src/auth.ts](../src/auth.ts), [login view](../src/views/Login.svelte) |
| Data and relations | [schema.ts](../src/server/db/schema.ts), [relations.ts](../src/server/db/relations.ts) |
| Seeds and administration | [dictionary data](dictionary-data.md), [cli.ts](../cli.ts), [src/seeding](../src/seeding), [update of existing databases](../src/server/admin/update-dictionary.ts), [test library](../src/seeding/test-library.ts) |

## Data model

SQLite is accessed through Bun SQLite and Drizzle; the connection enables WAL.
Better Auth owns users, sessions and accounts. Application tables include:

- **Characters and components:** dictionary readings/definitions, the shared memory aid and word family of each reading, and character
  decompositions.
- **Phrases:** shared word/phrase records, keyed by normalized Hanzi and
  pinyin. A self-referencing junction stores ordered segments and their parts
  of speech.
- **Flashcards:** a user-to-phrase association, unique per user and phrase, with the user's note.
  Each card has direction rows containing FSRS state and due dates.
- **Review logs:** per-direction ratings and state transitions, written with every review.
  The rating enum includes `hard`,
  which is deliberately not offered to users.
- **User settings:** one JSON value per user with only what the user changed; see
  [user-settings.ts](../src/lib/settings/user-settings.ts) for the defaults.
- **Known phrases:** words the user said they know, which have a flashcard too; used by the reader and the suggestions.
- **Reader texts:** up to 500 texts per user, with their pinyin, rough level and the count of each word, so
  that they are split only when they change. Each has its origin (user or AI) and whether it is finished. One more, the text
  of the day, does not count and is replaced by the next. What AI said about
  their sentences is stored with them, and what it said about words and names as one JSON value, such as `{"words":[{"word":"垃圾","isKey":true}]}`. New kinds of help need no migration.
- **Skipped phrases:** suggestions a user does not want now, with the time until which they stay hidden.
- **Training items:** the last answers and the choices about one character, part of characters, tone or pair, measure word, or grammar point, and pairs that the user confused. Such as "hear", "2-4", [true, false], or
  "mix-ups", "买|卖", [{"day":"2026-12-29","asked":"买","isRight":false}].
- **Tags:** user-owned records joined many-to-many with flashcards.
- **Word lists:** a list, or a section with the list as its parent, and their words in order. A word is stored as Hanzi and
  pinyin (empty while its reading is open), without a reference to phrases, because the dictionary may not have it yet.
  Such as "银行", "yin2hang2" in "Lesson 1".

The server runs Drizzle migrations on startup and then initializes a separate
SQLite FTS5 index and triggers for phrase definitions
([fts.ts](../src/server/db/fts.ts)). Phrase search combines that index with
Hanzi/pinyin matching and ranking. Do not assume a freshly migrated database
contains seed data: generation and insertion are separate operations.

## API and trust boundaries

Controllers and DTOs live under [src/server/api](../src/server/api); services
perform database operations. Main API groups are `/api/dictionary`, `/api/characters`,
`/api/flashcards`, `/api/reader`, `/api/suggestions`, `/api/tags`, `/api/word-lists`, `/api/tones`, `/api/listening`, `/api/walking`, `/api/training`, `/api/statistics`, `/api/settings` and `/api/debug`, alongside `/api/auth`. The backend resolves
the Better Auth session for application API calls; user-owned operations use
the resolved user. Public sign-up is explicitly disabled by the server.

AI is different: the browser calls DeepSeek directly with a key stored
in local storage. Browser preferences and the current review session are not server
data. See [development](development.md) for setup and operational details.
