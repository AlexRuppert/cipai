# Cipai

Cipai is a Chinese dictionary and flashcard application for its owner and a few
friends. Search a local
dictionary by Hanzi, pinyin, or meaning; optionally look up entries with AI;
save words and phrases to a personal library; and organize them with tags and lists.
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

## Documentation

- [Concepts and product intent](docs/concepts.md)
- [Current behavior and workflows](docs/business-logic.md)
- [Roadmap: known gaps, open topics and next steps](docs/roadmap.md)
- [Grammar catalogue: sources and what was left out](docs/grammar-catalogue.md)
- [Architecture and data model](docs/architecture.md)
- [Technical stack and coding guide for agents](docs/technical-guide.md)
- [Natural voice: how it runs, and voices on the iPhone](docs/natural-voice.md)
- [Development, configuration, and operations](docs/development.md)
- [Guidance for coding agents](AGENTS.md)

Concepts describes how Cipai is meant to work, and the roadmap lists what is
missing. The other documents describe the current implementation. Consult the linked source files when changing it.

## Sources

- **Dictionary:** [CC-CEDICT](https://cc-cedict.org), with changes, under
  [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The same license applies to the dictionary files that are made
  from it.
- **HSK words:** two lists under the MIT license, named in [their license file](src/assets/data/hsk/LICENSE.txt).
- **How English words are spoken:** `us_gold.json` and a part of `us_silver.json` of [misaki](https://github.com/hexgrad/misaki), under the [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0).
