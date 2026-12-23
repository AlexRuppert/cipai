# Development and operations

## Prerequisites and configuration

Install [Bun](https://bun.sh/) and run `bun install` from the repository root.
The lockfile is `bun.lock`. Bun loads a root `.env` for server and CLI
commands; Vite loads it for the development proxy. Create the database's
parent directory before starting the server.

| Setting | Purpose |
| --- | --- |
| `PORT` | Backend port; set it explicitly (for example `3000`). Vite proxies `/api` to this port. |
| `DB` | SQLite file path; defaults to `./db/sqlite/db.sqlite`, relative to the working directory. |
| `BETTER_AUTH_URL` | Backend's public base URL; configure it for the environment. The auth configuration otherwise uses `https://cipai.fly.dev/` as a trusted-origin fallback. |
| `BETTER_AUTH_SECRET` | Better Auth signing secret. Set a strong, persistent secret; do not commit it. |

For local development, set `PORT=3000` and
`BETTER_AUTH_URL=http://localhost:3000` in `.env`, choose a persistent
`BETTER_AUTH_SECRET`, and create `db/sqlite` if using the default database
path. The server auth configuration also trusts `http://localhost:5173`; if
using another frontend origin, check the trusted origins in
[auth.ts](../src/auth.ts). Keep `.env`, SQLite files, and credentials out of
version control.

## First run

1. Start the backend with `bun run dev:server`. It runs the existing
   migrations and initializes the phrase FTS index. Leave it running.
2. In another terminal, generate dictionary files with
   `bun run seed:generate`, then insert them with
   `bun run cli seed dictionary`. Generation writes `dist/seeds`; it does not
   populate the database by itself.
3. Create a user with
   `bun run cli users add --username <username> --password <password>`.
   The password argument can be exposed in shell history and process listings;
   use a suitable private environment and avoid recording the command.
4. Start `bun run dev:ui` and open the URL Vite prints. Sign in with the
   provisioned account.

AI search is optional. Configure a DeepSeek API key in Settings; it is stored
in browser local storage and sent directly from the browser to DeepSeek. The
client also checks `DEEPSEEK_API_KEY` when a `process.env` object is available,
but a server-side environment variable alone should not be assumed to
configure the browser.

## Commands

| Command | Purpose |
| --- | --- |
| `bun run check:ui` | Svelte checks and the Vite-config TypeScript check, without emitting declarations or installing a development certificate. The app check also covers the CLI and scripts. |
| `bun run test:server` | Run Bun tests. |
| `bun run build` | Build the Vite UI and Bun server, generate seed files, and build the CLI. |
| `bun run cli --help` | List administrative commands; subcommands also support `--help`. |
| `bun run migration:generate` | Generate migrations from the Drizzle schema. |
| `bun run migration:migrate` | Apply generated migrations using drizzle-kit. |

`seed phrases --update` replaces the definitions of existing phrases with the
same Hanzi and pinyin, including AI entries.

The CLI also provides user listing, per-dictionary seeding, flashcard repair,
and an explicit migration command. `clear dictionary` is destructive: it
deletes every phrase but currently leaves the flashcards that refer to them
behind as orphans, because foreign keys are not enabled (see the
[roadmap](roadmap.md#known-defects)). Back up the database before using it. See [cli.ts](../cli.ts)
for the current options.

Change the Drizzle schema rather than writing migration files by hand; use
drizzle-kit to generate migrations. The runtime's FTS setup is separate from
the generated schema migrations.

## Deployment

The [Dockerfile](../Dockerfile) expects `bun run build` output in `dist` and
copies the UI, server, CLI, seeds and migrations into the image. It starts
`bun ./server` with production mode and port 8080. The
[Fly configuration](../fly.toml) mounts persistent storage at `/app/db`, which
contains the default SQLite path. Configure authentication settings and
secrets for the deployed origin, and preserve the database volume.
