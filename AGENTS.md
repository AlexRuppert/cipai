# Agent guidance

Chinese dictionary and flashcard app: Svelte 5 SPA (Vite, not SvelteKit), Elysia
on Bun, Drizzle with SQLite. Used mostly as an installed web app (PWA) on iPhones,
so Safari on iOS is the browser that must work. The code is authoritative when it and the
documentation differ.

## Check your work

| Command | Use |
| --- | --- |
| `bun test <file>` | Fast loop while editing. |
| `bun run verify` | Types, lint, formatting, migrations and all tests, in parallel. Run before finishing. Prints details only for failures. Run it alone: beside other heavy checks, its tests time out. |
| `bun run format` | Fix formatting. |

All checks pass on a clean checkout, so any failure comes from the current
change. Tests use an in-memory database and never touch real data.

- Fix a bug by first writing a test that fails because of it.
- API behavior: copy the pattern in
  [flashcards.test.ts](src/server/api/flashcards/flashcards.test.ts), using the
  helpers in [src/test/api.ts](src/test/api.ts). Test access by a second user.
- Browser API clients: see [client.test.ts](src/lib/api/client.test.ts), which
  runs them against the real server app.
- Test logic without a browser: move it out of the component into `src/lib` and use
  `bun test`. Keep these tests fast, with no setup, network or running server.
- After changing a screen, run it once with `bun run ui <route> [actions]` (about five
  seconds, no setup). Try all cases in that one run, separated by `restart`. Check its output and, if needed, the HTML with `eval=`. Do not open
  the screenshots: they cost too many tokens, and the user does the visual checks; see
  [browser tests](docs/development.md#browser-tests). Add automatic browser tests only
  when the user asks, never to `verify`.
- After changing search or its database queries, compare results with
  `bun run search:snapshot`. After changing the dictionary's data, the order of search results or
  the splitting of texts, run `bun run dictionary:check`. Do not write throwaway scripts against
  the database in `.env`: it holds real data.
- The user checks the iPhone without being reminded, so do not ask for it.

## Read only what the task needs

Everything printed stays in the context for the whole session. Search first, then read the lines or the
section that matter instead of whole files, and do not print several large files in one command.

| Task | Read |
| --- | --- |
| Find code | [Architecture](docs/architecture.md), "Where to start" |
| Change product behavior | [Concepts](docs/concepts.md) (intent; [AI](docs/concepts/ai.md), [training](docs/concepts/training.md)), the matching part of [business logic](docs/business-logic.md) (today), [roadmap](docs/roadmap.md) (the difference) |
| Resume earlier work | [Roadmap](docs/roadmap.md), "Open"; keep it current |
| Change API, database, search, AI or speech | The matching section of the [technical guide](docs/technical-guide.md) |
| Change dictionary entries, readings, HSK levels or seeds | [Dictionary data](docs/dictionary-data.md) |
| Edit a `.svelte` file | [Svelte instructions](.github/instructions/svelte-components.instructions.md) |
| Change CSS, browser APIs, speech, storage or PWA setup | [Safari on iOS](docs/technical-guide.md#safari-on-ios) |
| Use a Skeleton component | Its page in the [Skeleton index](.github/skeleton/README.md), never the whole folder |
| Change reading aloud or its voices | [Natural voice](docs/natural-voice.md) |
| Setup, CLI, deployment | [Development](docs/development.md) |
| Upgrade dependencies | [Upgrading dependencies](docs/development.md#upgrading-dependencies) |

## Rules the checks cannot enforce

- Do not invent product intent. If concepts does not answer a product question,
  ask the user, then record it there and in the
  [decisions](docs/concepts/decisions.md), which are for searching, not for reading.
- Never write or edit migration files. Change the schema and run
  `bun run migration:generate`.
- Take the user from the session, never from client input, and scope every query
  on user-owned data to that user.
- Never run destructive commands against a real database.
- Only the user starts builds, checks and deployments on GitHub: no workflow may run on push,
  pull request or a schedule.
- Minimize taps: keep common actions visible instead of behind menus, and open a dialog
  ready to use.
- Height is scarce on phones: one row of controls above the content, and use free space, such as the corner
  beside the dial, before the content gives up any.
- Answer user interactions in the UI with subtle, short transitions and animations,
  never annoying or distracting ones, and respect the user's reduced-motion setting.
- Prefer the platform, Svelte or an existing dependency over a new one.
- When a change needs a manual step in production, add it to the
  [production to-do](docs/production-todo.md).
- When a change closes a gap, update business logic and remove the gap from the
  roadmap in the same change. Keep the other documents and the [README](README.md) current when they are affected.
- After a long or complex task, follow the
  [retrospective skill](.claude/skills/retrospective/SKILL.md) before the final answer.
- The user commits. Do not commit, offer to, or mention commit status.
