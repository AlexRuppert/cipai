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
| `DEBUG_TOOLS` | `1` shows the debug menu, which lets users skip time; see [testing spaced repetition](#testing-spaced-repetition). |
| `TEST_USERNAME`, `TEST_PASSWORD` | Local account for the [test library](#test-library), which may be overwritten at any time. Never set them in production. |
| `BETTER_AUTH_SECRET` | Better Auth signing secret. Set a strong, persistent secret; do not commit it. |

For local development, copy [.env.example](../.env.example) to `.env`, choose a
persistent `BETTER_AUTH_SECRET`, and create `db/sqlite` if using the default database
path. Outside production, the login also accepts the Vite server on port 5173 of
`localhost` and of home network addresses (`192.168.*` and `10.*`), with http and https. For
another frontend origin ("Invalid origin" at the login), change `trustedOrigins` in
[env.ts](../src/server/env.ts). Keep `.env`, SQLite files, and credentials out of
version control.

## First run

1. Create and fill the database with `bun run db:init`. It applies the
   migrations, generates the dictionary files in `dist/seeds` if they are
   missing, and inserts them. It takes about a minute and is safe to run again:
   it never deletes data and seeds only an empty dictionary. If `TEST_USERNAME` and
   `TEST_PASSWORD` are set, it also creates that account and fills it with the
   [test library](#test-library), unless it has cards or tags already.
2. Sign in later with the test account, or create another user with
   `bun run cli users add --username <username> --password <password>`.
   The password argument can be exposed in shell history and process listings;
   use a suitable private environment and avoid recording the command.
3. Start the backend with `bun run dev:server` and leave it running.
4. In another terminal, start `bun run dev:ui` and open the URL Vite prints.
   Sign in with the test account or the one you created.

To reset the database, stop the server, move the database file and its `-wal`
and `-shm` files away, and repeat step 1. To get only the test words and their history
back, [restore the test library](#test-library) instead.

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
| `bun run ui` | Try a screen in a real browser with test data; see [browser tests](#browser-tests). |
| `bun run smoke` | Try the built server, UI and CLI as the Docker image runs them, on an empty temporary database. Build first. |
| `bun run search:snapshot save`, then `compare` | Show whether a change alters dictionary results or their speed, and which examples do not find the expected word first. Reads a copy of the local database. |
| `bun run seed:generate` | Make the seed files of the [dictionary](dictionary-data.md) again, in ten seconds. `bun run build` does it too. |
| `bun run dictionary:check [parts...]` | Check texts, readings, levels and parts in these files, the readings in the reader, and the search. Needs no database. |
| `bun run ai:try <prompt> '<json>'` | Send one real request to the AI to judge a prompt. Costs tokens; the same request again shows the saved answer. For a prompt about an image, give `--image <PNG file>` instead of the JSON. |
| `bun run api:timing [path]` | Time API requests on the test library, in memory. `--dictionary` adds the full dictionary, `--large-library` also 4,000 known words, `--lists` a word list with 2,000 words. |
| `bun run test:server` | Run Bun tests on an in-memory database. |
| `bun run lint`, `bun run format` | Run oxlint; format with Prettier. |
| `bun run cli db check` | Report rows whose parent row is missing. Changes nothing. |
| `bun run build` | Build the Vite UI and Bun server, generate seed files, and build the CLI. |
| `bun run cli --help` | List administrative commands; subcommands also support `--help`. |
| `bun run cli flashcards advance` | Let days pass for one user; see [testing spaced repetition](#testing-spaced-repetition). |
| `bun run cli entries show <hanzi>` | Show a dictionary entry; see [correcting and deleting entries](#correcting-and-deleting-entries). |
| `bun run cli test-library restore` | Put the test account back to its original state; see [test library](#test-library). |
| `bun run cli repair pinyin` | Once, for a database seeded before ü was fixed: corrects stored pinyin, keeps flashcards and removes unused duplicates. |
| `bun run db:init` | Apply migrations, seed an empty dictionary and create the test account. |
| `bun run migration:generate` | Generate migrations from the Drizzle schema. |
| `bun run migration:migrate` | Apply generated migrations using drizzle-kit. |

`seed dictionary --update` brings an existing dictionary to the seed files, after `bun run seed:generate`. Cards, lists, corrections and what AI
wrote stay; see [existing databases](dictionary-data.md#existing-databases).

The CLI also provides user listing, per-dictionary seeding, flashcard repair,
and an explicit migration command. Two commands
are destructive, so back up the database first: `users remove` also deletes the
user's flashcards and tags, and `clear dictionary` deletes every phrase together
with all flashcards of all users. The latter refuses to run without `--force`
when flashcards exist. See [cli.ts](../cli.ts) for the current options.

### Correcting and deleting entries

Users correct AI entries in the app. These commands are for the owner and work for all users.
`correct` and `delete` only show what would happen, until `--force` is added:

```sh
bun run cli entries show 行 --pinyin háng
bun run cli entries correct 猫 --meaning "cat" "(coll.) modem" --measure-word 只
bun run cli entries correct 猫 --example "猫很小。" "mao1 hen3 xiao3" "The cat is small." --force
bun run cli entries correct 猫 --no-example --force
bun run cli entries delete 旁边的咖啡非常好喝 --force
```

- `--pinyin` is needed only if several entries have the same Hanzi. The command then lists them.
- `--meaning` replaces all meanings, so give every one that should stay.
- Hanzi and pinyin cannot be corrected, because they identify the entry.
- Original entries cannot be deleted. An entry in use by a flashcard or a longer phrase is
  retired: hidden from search, but kept for them.
- On the deployed server, run `bun ./cli entries ...` in `/app` through `fly ssh console`.

## Tests

`bun test` is the base: it takes seconds, uses an in-memory database, and needs no
`.env`, seeding, browser or running server. Keep it that way. Logic that
matters should be testable here, outside the component. For several files, add `--parallel=4` as `verify` does: without
it, they share one database and some server tests fail.

`bun run verify` adds the static checks. For the types alone, use `bun run check:ui`: a plain `tsc --noEmit` checks nothing here and always succeeds. The type check is the slowest part; it
keeps a cache in `.svelte-check`, so the first run takes longer. The folder can be
deleted at any time.

### Testing spaced repetition

Nothing here waits for real time to pass.

- **Automatically:** [fsrs.service.test.ts](../src/server/api/fsrs/fsrs.service.test.ts)
  passes dates to the scheduling function.
  [management.test.ts](../src/server/admin/management.test.ts) reviews a card through
  the API over simulated months, using the command below.
- **To compare intervals:** `bun run intervals good good again` prints when an answer would
  come back after each rating, at every retention level, including our overrides of FSRS.
- **By hand in the app:** with `DEBUG_TOOLS=1`, every signed-in user has "Debug"
  under More, with buttons to skip time. Production has this on in
  [fly.toml](../fly.toml); remove it there and deploy to turn it off.
- **By hand in the terminal:** the command below works without that setting, and while
  the server runs. It prints every direction with its state and when it is due;
  `--days 0` only shows them, and parts of days such as `--days 0.01` are possible.

```sh
bun run cli flashcards advance --username <username> --days 5
```

Both move the schedules and review history of that one user into the past, which has the
same effect as waiting; no other account changes. Moving only the due dates would not
work: FSRS calculates with the time since the last review. **There is no undo**, so the
simulated days stay in that user's history. On the deployed server, run
`bun ./cli flashcards advance ...` in `/app` through `fly ssh console`.

### Test library

The account named by `TEST_USERNAME` has about 150 HSK 1 and HSK 2 words, a few AI
phrases, tags, and a simulated review history. There are words that were missed again and
again, are due now or soon, long overdue, well known, locked, half learned or new.

To put everything back after trying something, use either:

- More, Debug, "Restore test library", with `DEBUG_TOOLS=1`;
- `bun run cli test-library restore`, which also prints which word is in which state.

Restoring **deletes all cards, tags and settings of the test account**, including ones you
added. Dates are relative to the moment of restoring, so the state is always the same.
Other accounts and the dictionary stay, and without `TEST_USERNAME` nothing can be
restored. Words, histories and tags are in
[test-library-data.ts](../src/seeding/test-library-data.ts) and
[tags.ts](../src/seeding/tags.ts).

### Browser tests

For a quick look at a change, use `bun run ui`. It needs no build, login, `.env` or
database and takes about five seconds (the first run is slower): it compiles the
current code, signs in a user with a few words in an in-memory database, and
controls an installed Edge or Chrome through Bun's built-in `Bun.WebView`.

```sh
bun run ui review "click=Show answer" "click=Good" "click=Good#2" shot
bun run ui review --test-library answer=all "wait=Still due" text   # the end of a session
bun run ui library --width 1000
bun run ui library --test-library   # the 150 words of the test library
bun run ui characters --large-library --slow text   # 4,000 known words of the full dictionary
bun run ui search --empty text      # an empty library; prints the screen as text
bun run ui search --dictionary --slow --build # full dictionary, slow phone, optimized code from the real server with its headers
bun run ui library --test-library --build --slow "profile=code"   # like eval, and says in which functions the time went
bun run ui library --ai "click=Explain" text   # answers of AI are faked and cost nothing
bun run ui tones --mic=4,silence,1 "click=Speak" "click=Start"   # a synthetic voice says these tones, one for each recording
bun run ui --serve   # stay open, for your own browser
```

**Try several cases in one run,** separated by `restart`, as in
`bun run ui tones "click=Speak" text restart "click=Hear" text`. Compiling the app takes most of the time, a further
case only about a second. Do not start several runs at the same time, or one beside `verify`: they slow each other down, and tests run into their time limit.

"The app did not start" with `reading 'nodes'`, or a screen that stays empty, right after importing a new icon or package is no bug of the change: Vite was still bundling it. Run it
again with `sleep=5` as the only action, because a run that fails early ends before the bundle is saved.

To search, fill the field: `bun run ui search --test-library "field=学习" "press=Enter" text`.

To try hotkeys: `bun run ui review keys "keys=Space,2" keys`. `keys` lists the keys that work now with their buttons, and `keys=` presses some.

To open a text in the reader, whose first field is the title: `bun run ui reader --ai "click=New text" "eval=document.querySelector('textarea').focus()" "type=我去图书馆学习。" "click=Read" "wait=known"`.
Its words are buttons with `data-token`. "Prepare with AI" then gives every sentence fake help.

`--hear 会长,silence,refused` fakes speech recognition; `"eval=heardTexts=['三百']"` changes what it understands next.

What takes longer than five seconds, such as sounds with `--voice`, needs `waitlong=`. A large button that has just appeared ignores a click, so put `sleep=1` before it.
A Chinese text that the natural voice reads needs `--dictionary`, as it says nothing about unknown words. Do not run two commands with `--voice` at once: each slows the other down until they fail.

After a click that opens another screen, `wait=` for a text on it before `field=`: screens load on demand.

When you do not know the exact labels, use `try=` instead of `click=`: a wrong `click=` ends the whole run, while `try=` lists the
controls that are there and goes on. The run still counts as failed.

`restart` also empties local storage, so what is there afterwards came from the account. Signing out is refused in this tool ("Invalid origin").
When `eval=` clicks by itself, skip buttons that are not visible (`checkVisibility({ visibilityProperty: true })`): the hidden "Next" of a training
is in the page and would skip the question.

To go through a round of small questions, open `'review?plan=%7B%22isLearning%22%3Atrue%7D'` (new words) or "Known words" in More, and answer in one `eval=`. Choose by
what is asked, not by position: a wrong answer comes back until it is right, so a script that guesses never ends. After an answer, the right options contain `[aria-label=right]`. A new word starts with "Show me" and "Ask me later",
which a script has to click too. Use `--dictionary` only if the content matters: starting takes twice as long.

To load a file, name it: `bun run ui settings "file=src/lib/transfer/samples/version-5.zip" "wait=2 words" "click=Load"`.

To start with something stored on the device, set it and reload; stores read it only once:
`"eval=(localStorage.setItem('cipai.mixed-practice.v1', '[…]'), location.reload(), 1)" "wait=Text"`.

To practice grammar, put a point into learning first, then reload and use `goto=grammar/practice`:
`"eval=fetch('/api/grammar/states',{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({changes:[{id:'ba',state:'learning'}]})}).then(r=>r.text())"`.

To lose the connection, use `offline`, and `online` to get it back: `bun run ui library --test-library sleep=4 offline goto=review text online sleep=2 text`. For a request that hangs, replace
`window.fetch` in `eval=` with a function whose promise never resolves.

`wait=` finds only texts, not placeholders or labels of fields. A card that asks for two answers needs `"click=Good" "click=Good#2"`.

It saves screenshots in `node_modules/.cache/ui` and fails on page errors, warnings and
controls that reach outside the screen. In `eval=`, look for an open popup
with `[data-part=content][data-state=open]`: the closed "More" menu is in the page too. `bun run ui --help` lists all actions. If a click has no effect,
a toast may cover the button (`click=Dismiss notification`), or it came within the 300 ms in which reviews ignore a
double tap (`"eval=new Promise((r) => setTimeout(r, 500))"`). Two reviewed
words are due and two are new; the test data is in [ui.ts](../scripts/ui.ts).

**Expected message:** "ResizeObserver loop completed with undelivered notifications" when the popup of a
character opens, also in the production build. The popup library measures the free space and passes it on as
`--available-height`, which [TextDisplay](../src/components/TextDisplay.svelte) uses as the maximum height, so
the popup changes its size once more, one frame later. This is harmless and was left as it is on purpose: with a fixed height
the popup could run off the screen, and hiding the message could hide a real endless loop. Look into it only if it
repeats without a tap or appears elsewhere.

There are no browser tests that run by themselves. When some are added:

- Run them only on demand, through their own command. Keep them out of
  `bun test`, `verify` and the GitHub workflows. They cost too much time, CPU and
  agent effort to repeat after small changes.
- Do not name them `*.test.ts` or `*.spec.ts`: `bun test` would run them.
- Use them for a few important flows, not for logic a unit test can cover.
- Use a WebKit engine rather than only Chromium. Desktop WebKit is still not
  Safari on iOS: it does not cover the home-screen app, speech or the on-screen
  keyboard.

### Checking on an iPhone

For changes to layout, speech, storage or the PWA setup, open the deployed app
from the home screen and try the affected flow. To try a change
before deploying, run `bun run dev:server` and `bun run dev:ui --host`, and open the
network address that Vite prints on the phone. The first load takes seconds with a black screen, because the
development server sends about 13 MB of unoptimized code. To test at real speed, stop it and
run `bun run build:ui` and `bun run preview:ui --host --port 5173` instead; the login only
accepts that port. It is also the way to try the service worker, which `dev:ui` does not have.

If the page stays black for longer, open the address in a private tab and accept the certificate
warning. If it loads there, Safari kept something old for the address in normal tabs: the exception
for an earlier certificate, or the service worker of `preview:ui`. Close its tabs,
delete the address in Settings > Apps > Safari > Advanced > Website Data and close Safari.

The certificate changes when the network addresses of the computer do, so this can come back. To
avoid the warnings, install `rootCA.pem` from `~/.vite-plugin-mkcert` on the phone and turn it on in
Settings > General > About > Certificate Trust Settings. Never share `rootCA-key.pem` from the same folder.

### The natural voice on a phone

`/voices.html` on the address of `bun run dev:ui --host` tries the [natural voice](natural-voice.md) alone: samples, your own text
(this needs the server and a login), the times, and whether it is stable. It is not part of the build.
The [round for walking](business-logic/walking.md) writes each step to the same log.

In development, this page and the app write every start, sound and failure of the voice, also from a phone, to
`node_modules/.cache/voices/log.txt`. It stays on this computer. Look there first when something fails on the iPhone, instead of
guessing on the computer.

`bun run ui settings --voice "try=Download the natural"` tries it on the computer without the internet, once its files are in
`node_modules/.cache/natural`. A computer can be several times slower than an iPhone.

## Upgrading dependencies

1. Run `bun outdated`. It misses pre-releases: check Drizzle and Elysia with
   `npm view <package> dist-tags`. Move to a pre-release only if the package is
   already on one.
2. Read the release notes of each new major version and search the code for what
   they change.
3. Run `bun run search:snapshot save` before installing and `compare` afterwards.
   Changed order counts as a change.
4. Run `bun run verify`, the three builds and `bun run smoke`.
5. A new version of `@humanspeak/svelte-virtual-list` no longer gets our patch in
   `patches/`. It keeps lists whose cards fit the screen at the top when a card grows,
   instead of scrolling to the end. Check if that is fixed (search for a word with one
   result and open its parts); if not, apply it again with `bun patch`.
6. `cedict-json` is the text of the dictionary. A new version changes thousands of entries, so follow
   [dictionary data](dictionary-data.md#changing-something).
7. Bun's version is in the [Dockerfile](../Dockerfile), both workflows and
   `@types/bun`. A test fails if they differ.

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

First read the [production to-do](production-todo.md) for one-off steps.

Run `bun run build`, then `fly deploy`, from the repository root. `dist` is not in
version control and the image is made from it, so an outdated build deploys old
code. The manually started "Fly Deploy" GitHub workflow verifies, builds and deploys
the chosen branch instead. "Verify" only runs the checks, builds and smoke test. Neither starts by itself,
which a test enforces. For a risky migration, first run
`fly volumes snapshots create <volume-id>`.

Before a migration, the server copies the database to `db.sqlite.before-migration` in the same folder, if there is room, and replaces the copy of the time before. To go back, deploy the
older code, stop the server and put the copy in place of `db.sqlite` without its `-wal` and `-shm` files. Everything since then is lost.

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
