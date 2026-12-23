# Development and operations

## Prerequisites and configuration

Install [Bun](https://bun.sh/) and run `bun install` from the repository root.
The lockfile is `bun.lock`. Bun loads a root `.env` for server and CLI
commands; Vite loads it for the development proxy. Create the database's
parent directory before starting the server.

| Setting | Purpose |
| --- | --- |
| `PORT` | Backend port; required, the server exits without it (for example `3000`). Vite proxies `/api` to this port. |
| `DB` | SQLite file path; defaults to `./db/sqlite/db.sqlite`, relative to the working directory. |
| `BETTER_AUTH_URL` | Backend's public base URL; configure it for the environment. The auth configuration otherwise uses `https://cipai.fly.dev/` as a trusted-origin fallback. |
| `BETTER_AUTH_SECRET` | Better Auth signing secret. Set a strong, persistent secret; do not commit it. |

For local development, copy [.env.example](../.env.example) to `.env`, choose a
persistent `BETTER_AUTH_SECRET`, and create `db/sqlite` if using the default database
path. The server auth configuration also trusts `http://localhost:5173`; if
using another frontend origin, check the trusted origins in
[auth.ts](../src/auth.ts). Keep `.env`, SQLite files, and credentials out of
version control.

## First run

1. Create and fill the database with `bun run db:init`. It applies the
   migrations, generates the dictionary files in `dist/seeds` if they are
   missing, and inserts them. It takes about a minute and is safe to run again:
   it never deletes data and seeds only an empty dictionary.
2. Create a user with
   `bun run cli users add --username <username> --password <password>`.
   The password argument can be exposed in shell history and process listings;
   use a suitable private environment and avoid recording the command.
3. Start the backend with `bun run dev:server` and leave it running.
4. In another terminal, start `bun run dev:ui` and open the URL Vite prints.
   Sign in with the provisioned account.

To reset the database, stop the server, move the database file and its `-wal`
and `-shm` files away, and repeat steps 1 and 2.

AI search is optional. Configure a DeepSeek API key in Settings; it is stored
in browser local storage and sent directly from the browser to DeepSeek. The
client also checks `DEEPSEEK_API_KEY` when a `process.env` object is available,
but a server-side environment variable alone should not be assumed to
configure the browser.

## Commands

| Command | Purpose |
| --- | --- |
| `bun run check:ui` | Svelte checks and the Vite-config TypeScript check, without emitting declarations or installing a development certificate. The app check also covers the CLI and scripts. |
| `bun run verify` | Run types, lint, formatting, tests and the check that the schema has no missing migration in parallel; prints details only for failures. |
| `bun run test:server` | Run Bun tests on an in-memory database. |
| `bun run lint`, `bun run format` | Run oxlint; format with Prettier. |
| `bun run cli db check` | Report rows whose parent row is missing. Changes nothing. |
| `bun run build` | Build the Vite UI and Bun server, generate seed files, and build the CLI. |
| `bun run cli --help` | List administrative commands; subcommands also support `--help`. |
| `bun run db:init` | Apply migrations and seed an empty dictionary. |
| `bun run migration:generate` | Generate migrations from the Drizzle schema. |
| `bun run migration:migrate` | Apply generated migrations using drizzle-kit. |

`seed phrases --update` replaces the definitions of existing phrases with the
same Hanzi and pinyin, including AI entries.

The CLI also provides user listing, per-dictionary seeding, flashcard repair,
and an explicit migration command. Two commands
are destructive, so back up the database first: `users remove` also deletes the
user's flashcards and tags, and `clear dictionary` deletes every phrase together
with all flashcards of all users. The latter refuses to run without `--force`
when flashcards exist. See [cli.ts](../cli.ts) for the current options.

## Changing the schema

The server applies pending migrations at every start, locally and in production.
A database records which ones it already has, so each runs once.

1. Change [schema.ts](../src/server/db/schema.ts).
2. Run `bun run migration:generate` and read the generated SQL. Look for dropped
   columns or tables, and for new required columns without a default: those fail
   on tables that already contain rows.
3. Restart the local server, which applies the migration to the local database.
   Tests run the same migrations on an empty database, so they do not show
   problems with existing data.
4. Run `bun run verify`, which fails if the schema has changes without a migration,
   and commit the schema and the migration folder together.
5. Deploy. The production server applies the migration when it starts.

Once a migration is committed or deployed, never change or delete it; correct a
mistake with another schema change and a new migration. To redo one that exists
only locally, delete its folder, reset the local database, and generate again.

Do not use `drizzle-kit push`: it changes tables without recording a migration,
and the server refuses to start on such a database. The FTS setup is separate from
the generated migrations.

## Deployment

Run `bun run build`, then `fly deploy`, from the repository root. `dist` is not in
version control and the image is made from it, so an outdated build deploys old
code. The manually started "Fly Deploy" GitHub workflow verifies, builds and deploys
the chosen branch instead. For a risky migration, first run
`fly volumes snapshots create <volume-id>`.

The [Dockerfile](../Dockerfile) expects `bun run build` output in `dist` and
copies the UI, server, CLI, seeds and migrations into the image. It starts
`bun ./server` with production mode and port 8080. The
[Fly configuration](../fly.toml) mounts persistent storage at `/app/db`, which
contains the default SQLite path. Configure authentication settings and
secrets for the deployed origin, and preserve the database volume.

To reset production, deleting all its accounts and flashcards:

1. Open the app so that its machine runs, then `fly ssh console`. In `/app`, run
   `mv db/sqlite db/sqlite-old && mkdir db/sqlite`.
2. Deploy. The server creates a new database from the migrations.
3. In a new `fly ssh console`, in `/app`, run `bun ./cli seed dictionary` and
   `bun ./cli users add --username <username> --password <password>`.
