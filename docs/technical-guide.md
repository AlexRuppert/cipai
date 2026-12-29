# Technical stack guide for coding agents

Use this guide as a starting point, not a substitute for reading the code
being changed. Existing code includes unfinished features and legacy shortcuts:
do not treat every example as a recommended pattern. Follow
[agent guidance](../AGENTS.md) and the project instructions linked there.
See [concepts](concepts.md) for intended product behavior and the
[roadmap](roadmap.md) for known gaps. Update this guide when the stack, integration boundaries or workflows change.

## Stack and runtime

Check [package.json](../package.json) and [bun.lock](../bun.lock) for the
actual installed versions before using version-specific APIs.

| Layer | What is used | Where to start |
| --- | --- | --- |
| Runtime and packages | Bun runs the backend, CLI, scripts and tests; dependencies are managed with Bun. | [package.json](../package.json), [development guide](development.md) |
| Frontend | Svelte 5 in runes mode, TypeScript, Vite, `svelte-spa-router`; client-rendered SPA, not SvelteKit. | [main.ts](../src/main.ts), [App.svelte](../src/App.svelte), [routes.ts](../src/routes.ts) |
| UI | Skeleton 5 Svelte components, Tailwind CSS 4, Lucide icons, Rose Pine theme. | [app.css](../src/app.css), [index.html](../index.html), [Skeleton index](../.github/skeleton/README.md) |
| Server and API | Elysia on Bun, Elysia Eden typed client, TypeBox-based DTOs, Better Auth. | [app.ts](../src/server/app.ts), [src/server/api](../src/server/api), [src/lib/api](../src/lib/api) |
| Database | Bun SQLite, Drizzle ORM and drizzle-kit; schema and relations are defined separately. | [connection.ts](../src/server/db/connection.ts), [schema.ts](../src/server/db/schema.ts), [relations.ts](../src/server/db/relations.ts) |
| Learning and language | `ts-fsrs`, `pinyin-tone-tool`, `chinese-lexicon`, character decomposition seeds, browser speech APIs. | [src/lib/dictionary](../src/lib/dictionary), [src/lib/speech](../src/lib/speech), [src/seeding](../src/seeding) |
| Charts | Apache ECharts with the SVG renderer, imported only through [echarts.ts](../src/lib/charts/echarts.ts) and only when a chart is shown. | [Chart.svelte](../src/components/Chart.svelte) |
| AI | A plain `fetch` calls DeepSeek directly from the browser. | [deepseek.ts](../src/lib/llm/deepseek.ts), [dictionaryLookup.ts](../src/lib/llm/dictionaryLookup.ts) |

`@/*` resolves to `src/*` via TypeScript paths and Vite's
`resolve.tsconfigPaths`; see [tsconfig.app.json](../tsconfig.app.json) and
[vite.config.ts](../vite.config.ts). Bun is required for server code using
`bun:sqlite`; do not assume a Node-only runtime. Svelte's experimental async
compiler option is enabled in [svelte.config.js](../svelte.config.js).
TypeScript 7 reads `.svelte` files through `contentMappers` in
[tsconfig.app.json](../tsconfig.app.json); svelte-check calls this support
experimental.
The `dev:ui` and `dev:server` processes are separate; Vite proxies `/api` to
the configured backend port. The production server serves the built UI.

## Frontend changes

1. Add or change screens in [src/views](../src/views) and register routes in
   [routes.ts](../src/routes.ts); use `goRoute` for known routes and the
   [query parameter helpers](../src/lib/query-params.ts) where applicable.
   Screens that few visits need are loaded `later`, which keeps the start small.
   Do not add SvelteKit `+page` files, server load functions, or `$app` imports.
2. Use `$props()` with an explicit typed `Props` interface; use `CustomElement`
   for components spreading HTML attributes. Use `$state` for mutable local
   state, `$derived` for computed state, snippets for composition, and typed
   callback props with `onclick`/other event attributes. Avoid legacy
   directives and event dispatchers.
3. Use `$effect` only for imperative side effects; keep effect bodies limited
   to calling functions, per the project instructions. Do not mutate props or
   use effects to maintain values that can be derived. Guard browser-only APIs
   so reusable modules remain safe to import outside a browser.
4. Prefer Skeleton components instead of rebuilding provided controls. Svelte
   components such as `Menu`, `Popover`, `Portal`, and `Toast` are imported
   from `@skeletonlabs/skeleton-svelte`; see
   [CopyButton.svelte](../src/components/CopyButton.svelte) and
   [AddToLibraryButton.svelte](../src/components/AddToLibraryButton.svelte).
   Use the existing theme, presets and Tailwind utilities before adding custom
   styles or dependencies.
5. Shared reactive values use the local rune-backed `writable` helper and
   `.value` in [svelte.svelte.ts](../src/lib/svelte.svelte.ts). Settings are
   explicitly persisted/hydrated in [app.ts](../src/stores/app.ts); the
   review session lives in its view and is loaded again each time. Choose
   the appropriate owner and persistence deliberately.

`CustomElement` accepts only real HTML attributes, so an undeclared prop fails
the type check. Consult
the [component-specific instructions](../.github/instructions/svelte-components.instructions.md)
when editing components.

## API changes: trace the whole contract

Eden turns every text in a response that looks like a date, also `2026-12-24`, into a `Date`,
while its type stays `string`. Convert it back in the API client, as in
[statistics.ts](../src/lib/api/statistics.ts).

JSON responses and files of the UI of 1 KB and more are sent with gzip, in development too; see
[compression.ts](../src/server/api/compression.ts).

The normal flow is view/component -> `src/lib/api` Eden client -> Elysia
controller -> service -> Drizzle -> DTO response. When adding or changing an
endpoint:

1. Define or update request/query/response shapes in the relevant `*.schema.ts`.
   Existing DTOs use `drizzle-typebox` row schemas plus Elysia `t` schemas and
   `Static` types; see [tags.schema.ts](../src/server/api/tags/tags.schema.ts).
   Expose only fields the client needs, not internal ownership fields or secrets.
2. Add validation to the controller, call the service, and handle missing
   records and expected constraint errors explicitly. Existing controllers use
   [idColumn](../src/server/api/schema.ts) and
   [getDbErrorCode](../src/server/db/errors.ts) where appropriate. Ensure the
   controller is mounted through [app.ts](../src/server/app.ts).
3. Use [stripToSchema](../src/server/api/response.ts) where a response DTO is
   required: it clones and cleans the value and throws if the result does not
   validate. Keep nested mappings and DTO requirements aligned.
4. Update the typed client and all affected consumers. Clients share
   [client.ts](../src/lib/api/client.ts), which has a **type-only** import of
   `App` from the server; do not turn that into a runtime server import in
   browser code. Eden returns `data` and `error`; surface errors to the user.
   The existing [error handler](../src/lib/api/error-handler.ts) shows a toast
   but also returns fallback values; don't mistake those fallbacks for proof
   that a request succeeded. The client never rejects: no connection, 30 seconds without an
   answer and unreadable answers all become an `error`. Only complete timestamps become a `Date`.
5. Throw unexpected errors instead of catching them:
   [errors.ts](../src/server/api/errors.ts) logs them and sends the client a
   generic message. Return expected failures with `status(...)`.
6. Put writes that belong together in one `db.transaction`, as in
   `FlashcardsService.create`. Transactions are synchronous here: use `.run()`
   and `.get()`, and no `await` inside.
7. Verify the resulting request and response shape end to end, including
   empty results, invalid input and failures. Type inference alone does not
   test runtime validation.

The application API is mounted with the Better Auth session resolver; see
[auth.ts](../src/auth.ts), [context.ts](../src/server/api/context.ts), and
[server.ts](../src/server.ts). For user-owned records, derive the user from
the authenticated session, never from a client-supplied user ID. Scope reads,
updates, deletes, joins and associated IDs to that user, and test cross-user
access. [access.test.ts](../src/server/api/access.test.ts) tries every endpoint without a
session, and those with `:id` also as another user; add a valid body there for a new one. Do not assume a query is correctly scoped merely because it uses the
shared auth helper; inspect the service. Dictionary data is shared, but
per-user facts attached to it, such as `hasFlashcards`, are not.
Preserve the explicitly disabled public sign-up unless requirements change.

## Database, search and seeds

- Define tables, indexes, constraints and application types in
  [schema.ts](../src/server/db/schema.ts); define Drizzle query relations in
  [relations.ts](../src/server/db/relations.ts). Better Auth's tables are in
  [auth-schema.ts](../src/server/db/auth-schema.ts). Check both schema and
  relations when changing a relationship.
- Relational `where` filters throw on `undefined`, so a missing user ID cannot
  return everyone's rows. Use `EmptyFilter` from `drizzle-orm/relations` only for
  a condition that is optional on purpose.
- Runtime and drizzle-kit use [drizzle.config.ts](../drizzle.config.ts) and
  `DB`. The connection enables SQLite WAL. The server applies existing
  migrations at startup; do not manually write migration files. Change the
  schema and use the project's drizzle-kit commands when migration generation
  is appropriate. Never run destructive database commands or use a real user
  database for tests without explicit authorization.
- Foreign keys are enforced on every connection, except while migrations run, so
  `onDelete: 'cascade'` works. Deleting a phrase row therefore deletes every user's
  flashcard for it. Show the contents of a phrase through
  [corrections.ts](../src/stores/corrections.ts), so that a correction appears at once in what
  was loaded before. Correct, delete and restore phrases only through
  [phraseMaintenance.ts](../src/server/api/dictionary/phrases/phraseMaintenance.ts),
  and call its `removeUnusedRetired` after deleting anything that uses phrases.
  Deletions in random order are tested in
  [leftovers.test.ts](../src/server/admin/leftovers.test.ts); add new kinds of data there.
- New entries and corrections share the `LIMITS` in
  [entry-content.ts](../src/lib/dictionary/entry-content.ts). The server refuses what is longer; AI answers
  are trimmed to them before they are shown.
- Phrase definition search has a separate FTS5 virtual table, triggers and
  one-time rebuild in [fts.ts](../src/server/db/fts.ts), initialized by the
  server after migrations. A schema or definition-storage change must consider
  the FTS index, existing data, trigger synchronization and upgrade behavior,
  not just new database creation. The matches are found in
  [phrases.service.ts](../src/server/api/dictionary/phrases/phrases.service.ts) and ordered in
  [search-ranking.ts](../src/server/api/dictionary/phrases/search-ranking.ts). Finding reads only
  `phrases_search_idx`, so a new condition on another column makes each search read the whole table.
  Words that should come first are listed in
  [search-examples.ts](../scripts/search-examples.ts); `bun run search:snapshot` checks them.
- Preserve phrase identity: [getKey](../src/lib/dictionary/dictionary.ts)
  normalizes Hanzi and pinyin. Use the existing
  [pinyin helpers](../src/lib/dictionary/pinyin.ts) rather than inventing
  another normalization; search queries go through `toSearchPinyin`. A phrase's ordered segments are themselves phrase
  records linked through a junction table.
- [generate-seeds.ts](../scripts/generate-seeds.ts) transforms installed
  dictionary data into `dist/seeds`; CLI seed commands load those files into
  SQLite. If seed shapes change, update generator, loader, DTOs and insertion
  together. Ensure the schema and FTS are initialized before seeding. Back up
  data before any operation that clears or replaces shared dictionary rows.
- Words that the dictionary package lacks are in [extra-entries.ts](../src/seeding/extra-entries.ts). The server adds the missing
  ones at each start, so a deployment needs no extra step. Entries that exist, also by AI, stay as they are.
- [character-roles.ts](../scripts/character-roles.ts) writes which parts of a character hint at its meaning and its sound to a file in version
  control that only the server loads. They often differ from the stored decomposition, which shows how a character is put together.
- [hsk-lists.ts](../scripts/hsk-lists.ts) writes the words of the ready-made HSK lists and stops if one has no entry. Check
  words with several readings by hand: the most frequent reading in the dictionary is sometimes the wrong one.

Some dictionary client calls are kept in memory by
[item-cache.ts](../src/lib/api/item-cache.ts), with five-minute TTLs configured
in [dictionary.ts](../src/lib/api/dictionary.ts). Consider stale data and
invalidation after writes. The batch helper assigns returned items to keys with a
`matches` function, so results may arrive in any order, and one key may have
several. Unknown keys are omitted and not cached. PWA/service-worker caching is separate, configured in
[vite.config.ts](../vite.config.ts). HTTP cache headers for the built UI are set in
[app.ts](../src/server/app.ts): files in `/assets` are cached for good because their
names contain a hash; everything else is checked on each request. The first start after a
deployment still shows the old version while the new one is installed, and the old files are gone
then. [main.ts](../src/main.ts) reloads the page when a missing one is needed.

## User settings

Settings of the account are one JSON value, checked on every read: a missing or invalid
value becomes its default. To add one, extend
[user-settings.ts](../src/lib/settings/user-settings.ts) and
[settings.schema.ts](../src/server/api/settings/settings.schema.ts); no migration is
needed. Renaming a setting resets it to its default. Keep secrets and settings
of a single device in [app.ts](../src/stores/app.ts).

## Backup format

[backup.ts](../src/lib/transfer/backup.ts) defines the file: names of its own instead of columns, no ids, words identified by Hanzi and
pinyin. The browser packs, unpacks and upgrades it and sends it in parts, because the server accepts 1 MB per request. The server checks
each item alone in [backup.schema.ts](../src/server/api/flashcards/backup.schema.ts), with a default for nearly everything, and merges
it in [import.service.ts](../src/server/api/flashcards/import.service.ts).

- **A new column** of user data makes a test in [export.test.ts](../src/server/api/flashcards/export.test.ts) fail. Add it to the export and
  import as an optional field with a default, or list it there as left out. The version stays.
- **A new table** of user data is not noticed by a test. Think of it yourself.
- **A change of meaning or structure** raises `BACKUP_VERSION`. Add a step to `UPGRADES` and a file to
  [samples](../src/lib/transfer/samples); never change the old steps and samples.
- **Another scheduling model** changes `SCHEDULE_MODEL`. Older schedules are then calculated from the answers. The step from 3 to 4
  names its model itself.

## Domain-specific integrations

- **FSRS:** [FsrsService](../src/server/api/fsrs/fsrs.service.ts) initializes
  one state row for each direction using the FSRS-7 model of `ts-fsrs`. It needs
  `stabilityFast` besides stability, and its intervals are fractions of days. A rating
  carries the direction's `reps` and `lastReview` as the user saw them; a mismatch returns
  409, so that a repeated request does not count twice. This also lets
  [unsent-answers.ts](../src/lib/flashcard/unsent-answers.ts) send answers again that were never
  confirmed; they are in local storage until then. After an undo or reset, `reps` and
  `lastReview` fit an answer that was saved before, so `revokedAt` refuses what was given
  earlier. Each log keeps the schedule before
  the review (`scheduleBefore`), which undo restores. Calculating it again would not be
  exact, because the retention or the rules may have changed. Code that moves dates must
  clear or move it too. What a session contains is decided in
  [review.ts](../src/lib/flashcard/review.ts), and how it proceeds in
  [session.ts](../src/lib/flashcard/session.ts). Whether Speak and Listen are still locked
  is not stored: use `isLocked` in
  [directions.ts](../src/lib/flashcard/directions.ts) wherever due dates are read. To test schedules without waiting, see
  [development](development.md#testing-spaced-repetition). The `hard` rating exists
  in the schema but is deliberately not offered in the UI.
- **AI:** [systemPrompts.ts](../src/lib/llm/systemPrompts.ts) imports both
  [prompt text](../llm/system-prompts/lookup-dictionary.md) and
  [response types](../llm/system-prompts/lookup-dictionary.ts) as raw text.
  `invoke` in [ai.ts](../src/lib/llm/ai.ts) loads them with the first request, so import only their type elsewhere.
  Keep those, the JSON parsing and the mapping in
  [dictionaryLookup.ts](../src/lib/llm/dictionaryLookup.ts) consistent.
  Model output is untrusted:
  [parseLookupResponse.ts](../src/lib/llm/parseLookupResponse.ts) validates it at
  the boundary, and must change together with the response types. The current key is stored in browser local storage
  and requests go to DeepSeek directly: don't log keys, commit them, or
  silently introduce another recipient for user input. For new actions, see
  [adding an AI action](#adding-an-ai-action).
- **Speech:** [speech-recognition.ts](../src/lib/speech/speech-recognition.ts)
  manages a shared browser recognition instance; [tts.ts](../src/lib/speech/tts.ts)
  reads everything aloud, also with the [natural voice](natural-voice.md). Browser support, permissions, voices and
  local versus remote recognition vary. Test unsupported and failure paths;
  do not assume microphone input is always processed locally. Voices change tones as
  speakers do (nǐ hǎo sounds like ní hǎo), so anything about what is heard must use `heardTones` in
  [tones.ts](../src/lib/tones/tones.ts), not the stored pinyin.
- **Spoken tones** are checked by pitch without speech recognition; see [checking spoken tones](#checking-spoken-tones).

### Checking spoken tones

| Step | Where |
| --- | --- |
| Measure the melody of the recording | [pitch.ts](../src/lib/tones/pitch.ts) |
| Compare it with typical shapes of all tones or pairs | `LIMITS` and `SHAPES` in [judge-tones.ts](../src/lib/tones/judge-tones.ts) |
| Decide how much worse than the best tones the expected ones may fit | `MARGINS` in [strictness.ts](../src/lib/tones/strictness.ts), one entry for each level |

The user chooses the level with the account setting `toneStrictness`. The default is in
[user-settings.ts](../src/lib/settings/user-settings.ts). Pairs of tones, with 276 words in three Windows voices
whose range was known (December 2026):

| Level | Correct tones accepted | Correct tones called wrong | Other tones accepted by mistake |
| --- | --- | --- | --- |
| Very lenient | 96–98% | 0–1% | 22–29% |
| Lenient | 94–96% | 1–2% | 15–19% |
| Normal (default) | 88–93% | 4–5% | 10–13% |
| Strict | 78–85% | 7% | 7–8% |
| Very strict | 69–79% | 13–17% | 5–6% |

The remaining recordings of correct tones were unclear. Normal is the default because Lenient accepts clearly more wrong
tones for only a few more correct ones. The limits were set with these same voices and without recordings of learners, so
expect worse results with real people.

**To change limits or shapes,** compare `bun run tones:check` before and after (Windows only); it prints these numbers for every
level. It also prints the melody of each failure. Look at those first: a melody with holes is a fault of the measurement
that no limit can repair. Passing tests are not enough, because their voice in [voice.ts](../src/test/voice.ts) draws
tones as textbooks do, which is much easier than real speech.

### Adding an AI action

The product rules are in [concepts](concepts/ai.md#ai). Every action is built from the same parts:

| Part | Where | Purpose |
| --- | --- | --- |
| Response type | `llm/system-prompts/<action>.ts` | The JSON format, sent as part of the prompt. |
| Prompt | `llm/system-prompts/<action>.md` | Fixed instructions, written from the template below. |
| Parser | `src/lib/llm/parse<Action>.ts` | Checks the answer before anything uses it. |
| Request | `src/lib/llm/<action>.ts` | Sends the prompt. Apart from the parser, because `bun test` cannot load the store with the key. |
| Tests | Next to the parser | Fixed answers: good, partly unusable and invalid. |

Prompt template:

```text
You are a <role>. Use prepended TS types. In: JSON <input>. Out: JSON <type> only.

- <one short rule per line: content, limits, special cases>
- Cannot answer: <the empty form of the type>.

Explanations in English. All ZH simplified. Strict JSON, omit nulls.
```

- **Always JSON, always checked.** Drop malformed optional parts and reject the answer if a
  required part is unusable. Show an error then, never save it, and do not ask again automatically:
  that costs tokens without a tap.
- **Keep it small.** Tokens cost the user money and time:
  - Send only the fields that the action needs, and of the learning data only a limited
    selection, never the whole library.
  - Limit each text in words, and say which field holds what, or the summary repeats the details.
  - Ask only for what is shown, with a limit on items and length, and nothing that the app
    already knows. Give each action its own low `max_completion_tokens`.
  - Keep instructions short and use an example only if results are worse without it.
  - Keep the system prompt identical in every call and put what varies in the user
    message, so that the provider can reuse the unchanged start from its cache.
  - Look for a saved answer before asking.
- **Pinyin needs an example in the prompt:** told only "with tone numbers", DeepSeek wrote one number for each word, as in `huoguo3`, which
  `readAiWord` rejects. Say that every syllable ends with its own number, and show `fu2wu4yuan2`.
- **Help for a text** has one prompt part, [text-help](../llm/system-prompts/text-help.md), for writing and preparing a text. A new kind of help needs a field there, in the parser and
  in [sentence.schema.ts](../src/server/api/sentence.schema.ts). Answers took 7 to 11 tokens per character, 12 seconds for 500 (December 2026).
- **Long answers** set `isLong`: more time, and [closeJson](../src/lib/llm/close-json.ts) keeps what was complete before a cut.
- **Images** are an option of `invoke`. DeepSeek scales small ones up, so size and `detail` do not change the price: a drawn character
  took about 345 tokens for prompt and image together, whether it had 128 or 512 pixels (December 2026). Save on the prompt and the answer instead.
- **Requests live in a store,** such as [explanations.ts](../src/stores/explanations.ts), never in a card:
  lists destroy the cards that are scrolled away, and a paid answer with them.
- **Save a paid answer even if the user leaves,** and check room or limits before asking. If saving fails, keep the answer for
  another try, as in [written-text.ts](../src/stores/written-text.ts), which also drops an answer that arrives after another user signed in.
- **Source and trust.** An original entry gets the source `LLM` when AI fills in a gap, so the source does not
  say whether the pinyin can be trusted. Use
  [isFromDictionary](../src/server/db/from-dictionary.ts) for that; it relies on the rank, which only
  seeding may set.
- **Seeding must spare what AI added.** `addCharacters` updates every column that is not excluded, and a
  column that the seeds lack would be cleared, so `memoryAid` and `wordFamily` are excluded there. Do the same for a new one.
- **Remove a changed item from the cache** with `forgetCached` in
  [item-cache.ts](../src/lib/api/item-cache.ts) if it is read through `cachedBatch`, as characters are.
  Otherwise the app shows the old one for up to five minutes and offers to pay again.
- **Never call the AI in automated tests or checks.** Replace `fetch` as in
  [deepseek.test.ts](../src/lib/llm/deepseek.test.ts), or pass fixed answers to the parser. Real
  answers cost tokens and differ each time. [preload.ts](../src/test/preload.ts) removes a key
  from `.env` for tests.
- **Real calls are allowed for exploring,** such as trying out a prompt, also by coding agents. Use
  them sparingly: a few single calls started on purpose, never in a loop, with automatic retries
  or in a script that others run routinely. `bun run ai:try` sends one request with a prompt and
  saves the answer in `node_modules/.cache/ai`; reuse it, also as a fixed answer for tests. Never
  print the key.

## Safari on iOS

The app is mostly used from the iPhone home screen, and every iOS check so far
has to be done by hand. Working in desktop Chrome proves little.

- **Support only the latest iOS.** Use whatever its Safari supports, and add no
  fallbacks or polyfills for older versions.
- **Check support first.** Look up Safari on iOS on MDN or caniuse before using a
  newer CSS feature or browser API. If the latest version lacks it, provide a
  fallback or do without it.
- **The checks do not catch this.** Vite's default target rewrites newer JavaScript
  syntax for Safari 16.4, but does not add missing APIs. TypeScript accepts
  everything in `es2025` and the DOM types, whether or not Safari has it.
- **Installed is not the same as a Safari tab.** Speech recognition can be missing or
  fail with `service-not-allowed` in home-screen apps even where the constructor
  exists ([WebKit bug 225298](https://bugs.webkit.org/show_bug.cgi?id=225298)).
  Handle the error event; feature detection alone is not enough. Messages are in
  [recognition-errors.ts](../src/lib/speech/recognition-errors.ts).
- **Start from a tap.** Call speech, audio, clipboard writes and microphone access
  directly in the event handler, before any `await`. The keyboard also opens only if a field takes
  the focus during the tap; see `editNote` in [notes.ts](../src/stores/notes.ts).
- **Microphone.** Recording needs no speech recognition, so it should work in the installed app, but this was not tried yet.
  [recorder.ts](../src/lib/speech/recorder.ts) turns the microphone off after each word, because iOS can play other sound quietly
  while it is on. The content security policy allows neither `blob:` nor `data:` addresses, so sound is played with
  the Web Audio API, not an audio element or a worklet.
- **Voices and silent mode:** see [natural voice](natural-voice.md#safari-on-the-iphone).
- **Chinese keyboard.** While pinyin is typed, the field already contains it, and Safari empties the
  field before it inserts the Hanzi. React to typing through
  [typed-text.ts](../src/lib/search/typed-text.ts), which waits for the chosen text.
- **Layout.** Use `svh` or `dvh`, not `vh`. Keep controls clear of the notch and home
  indicator with `env(safe-area-inset-*)`. The page covers the whole screen
  (`viewport-fit=cover`), so anything at an edge needs this. In the installed app, size
  the page with `height: 100%` (variant `installed:`): viewport units can include the
  status bar there, although the page starts below it.
- **Colors of the bars.** Safari ignores `theme-color`. It takes the color from fixed
  elements at the edges of the screen, and in the installed app it blurs the top of the
  page if there is none. The invisible `top-edge` and `bottom-edge` in
  [app.css](../src/app.css) provide it. Do not set the status bar style
  `black-translucent`: it brings the blur back
  ([how WebKit decides](https://github.com/rexdotsh/ios-pwa-top-blur)).
- **Popups.** Give each popover and menu `POPUP_ROOM` from [popup-room.ts](../src/lib/popup-room.ts), as LazyPopup does, and no height that ignores
  `--available-height`. Otherwise it reaches outside the screen or below the notch, where nobody can scroll to it.
- **Saving files.** Download links are unreliable in the installed app. Use
  [SaveFileButton.svelte](../src/components/SaveFileButton.svelte), which opens the share sheet and asks for a second tap if
  the first one is too long ago for Safari.
- **Manifest.** It is generated from [vite.config.ts](../vite.config.ts); do not add
  another file or link.
- **Storage can be cleared by the system.** Treat Cache Storage and local storage as
  replaceable; learning data belongs on the server, see [where data is kept](concepts.md#where-data-is-kept).
- **A store that keeps data of a user in local storage** needs `onOtherUser` and an import in
  [Login.svelte](../src/views/Login.svelte): a store that is not loaded cannot forget. A test checks the import.

## Validation

[AGENTS.md](../AGENTS.md) lists the commands and the test patterns to copy.

- `bun run verify` is defined in [verify.ts](../scripts/verify.ts). Lint rules are
  in [.oxlintrc.json](../.oxlintrc.json); add a rule there when a convention can be
  checked, instead of only describing it.
- [bunfig.toml](../bunfig.toml) preloads
  [preload.ts](../src/test/preload.ts), which forces an in-memory database.
  Importing [src/test/api.ts](../src/test/api.ts) applies the real migrations and
  FTS setup. Test files share a process, so create your own users and phrases.
- Set `DB_LOG=1` to print every SQL query.
- Browser tests run only on request; see
  [development](development.md#browser-tests).
- Checks and tests do not cover Safari, rendering, browser speech, service-worker caching
  or DeepSeek. For those, verify the actual flow and report what was not checked.
- Run the affected build (`build:ui`, `build:server` or `build:cli`) after changing
  dependencies or build configuration, then `bun run smoke`. The "Verify" GitHub
  workflow runs `verify`, all three builds and the smoke test, only when started by hand.
