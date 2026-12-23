# Cipai

Cipai is a Chinese dictionary and flashcard application. Search a local
dictionary by Hanzi, pinyin, or meaning; optionally look up entries with AI;
save words and phrases to a personal library; and organize them with tags.
The review interface is in progress: ratings are not yet saved or used to
reschedule cards.

The app is a Svelte 5 single-page frontend served by an Elysia/Bun backend,
with SQLite, Drizzle ORM, and Better Auth. This is a Vite application, not
SvelteKit.

## Get started

Install [Bun](https://bun.sh/) and dependencies with `bun install`, then follow
the [local setup guide](docs/development.md) to configure the database, create
an account, seed the dictionary, and run the frontend and backend.

```sh
bun run check:ui    # Svelte and TypeScript checks
bun run test:server # Bun tests
bun run build       # UI, server, dictionary seed files, and CLI
```

## Documentation

- [Business concepts and workflows](docs/business-logic.md)
- [Architecture and data model](docs/architecture.md)
- [Technical stack and coding guide for agents](docs/technical-guide.md)
- [Development, configuration, and operations](docs/development.md)
- [Guidance for coding agents](AGENTS.md)

The documentation describes the current implementation rather than promising
unfinished functionality. Consult the linked source files when changing it.
