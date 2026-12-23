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
| UI | Skeleton 5 Svelte components, Tailwind CSS 4, Lucide icons, Rose Pine theme. | [app.css](../src/app.css), [index.html](../index.html), [Skeleton reference](../.github/skeleton-ui-llm.txt) |
| Server and API | Elysia on Bun, Elysia Eden typed client, TypeBox-based DTOs, Better Auth. | [server.ts](../src/server.ts), [src/server/api](../src/server/api), [src/lib/api](../src/lib/api) |
| Database | Bun SQLite, Drizzle ORM and drizzle-kit; schema and relations are defined separately. | [connection.ts](../src/server/db/connection.ts), [schema.ts](../src/server/db/schema.ts), [relations.ts](../src/server/db/relations.ts) |
| Learning and language | `ts-fsrs`, `pinyin-tone-tool`, `chinese-lexicon`, character decomposition seeds, browser speech APIs. | [src/lib/dictionary](../src/lib/dictionary), [src/lib/speech](../src/lib/speech), [src/seeding](../src/seeding) |
| AI | OpenAI-compatible client calls DeepSeek directly from the browser. | [ai.ts](../src/lib/llm/ai.ts), [dictionaryLookup.ts](../src/lib/llm/dictionaryLookup.ts) |

`@/*` resolves to `src/*` via TypeScript paths and Vite's
`resolve.tsconfigPaths`; see [tsconfig.app.json](../tsconfig.app.json) and
[vite.config.ts](../vite.config.ts). Bun is required for server code using
`bun:sqlite`; do not assume a Node-only runtime. Svelte's experimental async
compiler option is enabled in [svelte.config.js](../svelte.config.js).
The `dev:ui` and `dev:server` processes are separate; Vite proxies `/api` to
the configured backend port. The production server serves the built UI.

## Frontend changes

1. Add or change screens in [src/views](../src/views) and register routes in
   [routes.ts](../src/routes.ts); use `goRoute` for known routes and the
   [query parameter helpers](../src/lib/query-params.ts) where applicable.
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
   explicitly persisted/hydrated in [app.ts](../src/stores/app.ts); review
   session state in [review.ts](../src/stores/review.ts) is in memory. Choose
   the appropriate owner and persistence deliberately.

The `CustomElement` index signature currently permits arbitrary values; it is
not a reason to introduce `any` in new props or callback signatures. Consult
the [component-specific instructions](../.github/instructions/svelte-components.instructions.md)
when editing components.

## API changes: trace the whole contract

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
   controller is mounted through [server.ts](../src/server.ts).
3. Use [stripToSchema](../src/server/api/response.ts) where a response DTO is
   required: it clones and cleans the value and throws if the result does not
   validate. Keep nested mappings and DTO requirements aligned.
4. Update the typed client and all affected consumers. Existing clients use
   `treaty<App>(window.location.origin)` with a **type-only** import of
   `App` from the server; do not turn that into a runtime server import in
   browser code. Eden returns `data` and `error`; surface errors to the user.
   The existing [error handler](../src/lib/api/error-handler.ts) shows a toast
   but also returns fallback values; don't mistake those fallbacks for proof
   that a request succeeded.
5. Verify the resulting request and response shape end to end, including
   empty results, invalid input and failures. Type inference alone does not
   test runtime validation.

The application API is mounted with the Better Auth session resolver; see
[auth.ts](../src/auth.ts), [context.ts](../src/server/api/context.ts), and
[server.ts](../src/server.ts). For user-owned records, derive the user from
the authenticated session, never from a client-supplied user ID. Scope reads,
updates, deletes, joins and associated IDs to that user, and test cross-user
access. Do not assume a query is correctly scoped merely because it uses the
shared auth helper; inspect the service. Dictionary data is shared, but
per-user facts attached to it are not: see the `hasFlashcards` defect in the
[roadmap](roadmap.md#known-defects).
Preserve the explicitly disabled public sign-up unless requirements change.

## Database, search and seeds

- Define tables, indexes, constraints and application types in
  [schema.ts](../src/server/db/schema.ts); define Drizzle query relations in
  [relations.ts](../src/server/db/relations.ts). Better Auth's tables are in
  [auth-schema.ts](../src/server/db/auth-schema.ts). Check both schema and
  relations when changing a relationship.
- Runtime and drizzle-kit use [drizzle.config.ts](../drizzle.config.ts) and
  `DB`. The connection enables SQLite WAL. The server applies existing
  migrations at startup; do not manually write migration files. Change the
  schema and use the project's drizzle-kit commands when migration generation
  is appropriate. Never run destructive database commands or use a real user
  database for tests without explicit authorization.
- Do not rely on `onDelete: 'cascade'`: foreign keys are currently not enabled,
  so deletes leave orphans. See the [roadmap](roadmap.md#known-defects) before
  adding or changing any deletion.
- Phrase definition search has a separate FTS5 virtual table, triggers and
  one-time rebuild in [fts.ts](../src/server/db/fts.ts), initialized by the
  server after migrations. A schema or definition-storage change must consider
  the FTS index, existing data, trigger synchronization and upgrade behavior,
  not just new database creation. Check search ranking and limits in
  [phrases.service.ts](../src/server/api/dictionary/phrases/phrases.service.ts).
- Preserve phrase identity: [getKey](../src/lib/dictionary/dictionary.ts)
  normalizes Hanzi and pinyin. Use the existing
  [pinyin helpers](../src/lib/dictionary/pinyin.ts) rather than inventing
  another normalization. A phrase's ordered segments are themselves phrase
  records linked through a junction table.
- [generate-seeds.ts](../scripts/generate-seeds.ts) transforms installed
  dictionary data into `dist/seeds`; CLI seed commands load those files into
  SQLite. If seed shapes change, update generator, loader, DTOs and insertion
  together. Ensure the schema and FTS are initialized before seeding. Back up
  data before any operation that clears or replaces shared dictionary rows.

Some dictionary client calls use browser Cache Storage via
[item-cache.ts](../src/lib/api/item-cache.ts), with five-minute TTLs configured
in [dictionary.ts](../src/lib/api/dictionary.ts). Consider stale data and
invalidation after writes. The batch helper currently associates returned
items with requested keys by array position: do not assume it handles
out-of-order or missing results correctly; verify or fix that behavior if a
change depends on it. PWA/service-worker caching is separate, configured in
[vite.config.ts](../vite.config.ts).

## Domain-specific integrations

- **FSRS:** [FsrsService](../src/server/api/fsrs/fsrs.service.ts) initializes
  one state row for each direction using `ts-fsrs`. The
  [review screen](../src/views/Review.svelte) currently logs ratings locally
  rather than submitting them. Do not describe the review loop as persistent
  or add scheduling assumptions without implementing and testing persistence,
  state transitions, user ownership and concurrency. The `hard` rating exists
  in the schema but is deliberately not offered in the UI.
- **AI:** [systemPrompts.ts](../src/lib/llm/systemPrompts.ts) imports both
  [prompt text](../llm/system-prompts/lookup-dictionary.md) and
  [response types](../llm/system-prompts/lookup-dictionary.ts) as raw text.
  Keep those, the JSON parsing and the mapping in
  [dictionaryLookup.ts](../src/lib/llm/dictionaryLookup.ts) consistent.
  Treat model output as untrusted and fallible; validate it at the boundary
  when changing this flow. The current key is stored in browser local storage
  and requests go to DeepSeek directly: don't log keys, commit them, or
  silently introduce another recipient for user input.
- **Speech:** [speech-recognition.ts](../src/lib/speech/speech-recognition.ts)
  manages a shared browser recognition instance; [tts.ts](../src/lib/speech/tts.ts)
  uses browser speech synthesis. Browser support, permissions, voices and
  local versus remote recognition vary. Test unsupported and failure paths;
  do not assume microphone input is always processed locally.

## Validation checklist

- Start with focused Bun tests, e.g.
  `bun test src/lib/flashcard/review.test.ts`; add tests for changed behavior
  and edge cases, not implementation details. Current tests use `bun:test`.
- Run `bun run check:ui` for Svelte and TypeScript checks and an appropriate
  build (`bun run build:ui`, `bun run build:server`, or `bun run build`) for
  the affected runtime. The full build also generates seed files.
- For backend/database work, use a temporary isolated SQLite path and test
  migrations, ownership and relevant data transitions. Never point destructive
  tests at the developer's or deployed database. For UI integration, verify
  the actual flow against a configured backend; static checks do not prove
  authentication, browser APIs or caching work.
- There is no lint script in the current package manifest. Follow the existing
  formatting and [.prettierrc](../.prettierrc); do not introduce a tool solely
  to make this checklist pass. Report checks not run and pre-existing failures
  accurately.
