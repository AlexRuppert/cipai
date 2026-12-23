# Agent guidance

Chinese dictionary and flashcard app: Svelte 5 SPA (Vite, not SvelteKit), Elysia
on Bun, Drizzle with SQLite. The code is authoritative when it and the
documentation differ.

## Check your work

| Command | Use |
| --- | --- |
| `bun test <file>` | Fast loop while editing. |
| `bun run verify` | Types, lint, formatting, migrations and all tests, in parallel. Run before finishing. Prints details only for failures. |
| `bun run format` | Fix formatting. |

All checks pass on a clean checkout, so any failure comes from the current
change. Tests use an in-memory database and never touch real data.

- Fix a bug by first writing a test that fails because of it.
- API behavior: copy the pattern in
  [flashcards.test.ts](src/server/api/flashcards/flashcards.test.ts), using the
  helpers in [src/test/api.ts](src/test/api.ts). Test access by a second user.
- Browser API clients: see [client.test.ts](src/lib/api/client.test.ts), which
  runs them against the real server app.
- Nothing tests rendered UI. Say so when a change affects it.

## Read only what the task needs

| Task | Read |
| --- | --- |
| Find code | [Architecture](docs/architecture.md), "Where to start" |
| Change product behavior | [Concepts](docs/concepts.md) (intent and decisions), [business logic](docs/business-logic.md) (today), [roadmap](docs/roadmap.md) (the difference) |
| Resume earlier work | [Roadmap](docs/roadmap.md), "Next session"; keep it current |
| Change API, database, search, seeds, AI or speech | The matching section of the [technical guide](docs/technical-guide.md) |
| Edit a `.svelte` file | [Svelte instructions](.github/instructions/svelte-components.instructions.md) |
| Use a Skeleton component | Its page in the [Skeleton index](.github/skeleton/README.md), never the whole folder |
| Setup, CLI, deployment | [Development](docs/development.md) |

## Rules the checks cannot enforce

- Do not invent product intent. If concepts does not answer a product question,
  ask the user, then record the decision there.
- Never write or edit migration files. Change the schema and run
  `bun run migration:generate`.
- Take the user from the session, never from client input, and scope every query
  on user-owned data to that user.
- Never run destructive commands against a real database.
- Prefer the platform, Svelte or an existing dependency over a new one.
- When a change closes a gap, update business logic and remove the gap from the
  roadmap in the same change. Add newly found gaps to the roadmap. Keep the other
  documents and the [README](README.md) current when they are affected.
