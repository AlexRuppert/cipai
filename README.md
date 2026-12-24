# Cipai

Cipai is a Chinese dictionary and flashcard application for its owner and a few
friends. Search a local
dictionary by Hanzi, pinyin, or meaning; optionally look up entries with AI;
save words and phrases to a personal library; and organize them with tags.
Review them with spaced repetition (FSRS), separately for reading, speaking and
listening.

The app is a Svelte 5 single-page frontend served by an Elysia/Bun backend,
with SQLite, Drizzle ORM, and Better Auth. This is a Vite application, not
SvelteKit.

## Get started

Install [Bun](https://bun.sh/) and dependencies with `bun install`, then follow
the [local setup guide](docs/development.md) to configure the database, create
an account, seed the dictionary, and run the frontend and backend.

```sh
bun run verify # types, lint, formatting, migrations and tests
bun run build  # UI, server, dictionary seed files, and CLI
```

## Licenses of data

The stroke order data comes from [hanzi-writer-data](https://github.com/chanind/hanzi-writer-data)
and [Make Me a Hanzi](https://github.com/skishore/makemeahanzi). It is derived from fonts by
Arphic Technology, under the [Arphic Public License](public/stroke-data-license.txt). Keep that
file and its link in Settings as long as the app contains the data.

## Documentation

- [Concepts and product intent](docs/concepts.md)
- [Current behavior and workflows](docs/business-logic.md)
- [Roadmap: known gaps, open topics and next steps](docs/roadmap.md)
- [Architecture and data model](docs/architecture.md)
- [Technical stack and coding guide for agents](docs/technical-guide.md)
- [Development, configuration, and operations](docs/development.md)
- [Guidance for coding agents](AGENTS.md)

Concepts describes how Cipai is meant to work, and the roadmap lists what is
missing. The other documents describe the current implementation. Consult the linked source files when changing it.
