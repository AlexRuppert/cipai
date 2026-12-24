# Overnight run, 24 December 2026, until 06:00

Working file for the unattended run. It is the only memory between rounds. Delete it
afterwards.

## Goals

Everything done tonight must serve one of these. They are derived from the
[concepts](docs/concepts.md); the quoted parts say where from.

- **G1 Trustworthy learning data.** Every answer counts exactly once, schedules follow the
  learning rules, and "no leftovers" remain after deleting.
- **G2 A session is quick and pleasant.** "Reasonably completable in about five minutes",
  a known card "takes two taps", nothing waits for the network.
- **G3 From meeting a word to learning it in seconds.** "Look up a word, save it to a personal
  library": the expected word comes first and adding it takes few taps.
- **G4 The user controls what is learned.** "Controlling the library": reset, remove, skills
  per card, filter by tag, sessions limited to tags.
- **G5 The user sees how well it is going.** Cards show "at a glance how well each
  direction is known"; the forecast and the end of a session are clear.
- **G6 A shared dictionary that gets better.** Users correct AI entries, the owner corrects
  everything, and corrections are never lost.
- **G7 Feels like an app on the iPhone.** Works in Safari from the home screen, survives bad
  connections and being sent to the background, and explains itself when something fails.
- **G9 Motivating, never nagging.** Progress feels good. No guilt, no lost streaks, no
  reminders, no pressure as in Duolingo.
- **G10 Fast.** Search results, the library and opening the app feel immediate.
- **G8 Easy to maintain.** Rules have tests, documents are right, and there is little code.

### Inventing features

The user's words: be creative, do not restrict yourself, think of cool and helpful new
features, just implement; what they do not like they remove in the morning.

Imagine the user: an adult with basic Chinese who is at ease with apps. What would make them
happy to open Cipai tomorrow? Features need no basis in the documents, may change the
schema and may go beyond earlier decisions in concepts. If one changes such a decision, say so
clearly in the feature document. Searching, adding and reviewing must stay quick.

One feature is one commit, so each can be reverted alone. Describe each in
`docs/overnight-features.md`: what it does and why, how to find it in the app, main files,
new dependencies, migrations, decisions made, known limits, and how to remove it.

## Where to work

All work happens in `C:\github\cipai-overnight`, a git worktree on the branch `overnight`. In
`C:\github\cipai` the user's dev server is running: it restarts on every change and applies
migrations to the user's real local database. So change nothing there except this file, and
never stop that server. The worktree has its own `.env` and its own database with the full
dictionary (`sqlite/overnight.sqlite`, made by `bun run db:init`); free ports are 3100 and up.
Start `bun run ui` with PowerShell, because it fails in Git Bash.

## Each round

1. Run `date`. From 05:30, start no new task: do "Closing" and stop. After 06:00, stop at once.
2. If an agent is still working on a task, end the round. If a task is marked `[~]` but no
   agent is running, it was interrupted (probably by the usage limit): look at what is
   already in the working tree and finish it.
3. Take the first open task, mark it `[~]` with the time, and give it to one fresh agent.
   One task at a time, because all agents share this working tree. The brief names the
   task, this file's rules and `AGENTS.md`. The agent reports in at most 15 lines.
4. When it reports, check the claims against the changed files, run `bun run verify`, and fix or
   undo what fails. Check that `docs/overnight-features.md` describes the work. Then commit
   with a clear message, without this file: `git add -A -- ':!overnight.md'`. Mark the task
   `[x]` and add at most five lines to the log, with the commit.
5. Start the next task at once. The timer only restarts work that stopped.

The main session coordinates: it does not read large files or long outputs itself.

## Rules

- Never ask the user anything. Decide, and write the decision into the feature document.
- Concepts and the goals above guide the work. Do not add to the decisions in concepts.
- A new dependency is allowed if it clearly beats the platform, Svelte and what is already
  installed. Check the exact package name and that it is maintained and widely used.
  30 findings existed before the run (`audit-before.txt` in the snapshots folder); leave those.
  Afterwards `bun audit` must report no vulnerability in it or in anything it brings along;
  otherwise remove it and restore `package.json` and `bun.lock` to their state before. Log it.
- No upgrades of existing dependencies, no always-on server, no automatic browser tests.
- Schema changes are allowed: change the schema and run `bun run migration:generate`. Never
  edit migrations, and never lose existing data. Note them in the production to-do.
- Only the coordinator commits, on the branch `overnight`, and only while no agent is working.
  The user allowed this for this run. Never push, deploy, rewrite history or call paid services.
- Never touch the database in `.env`. Tests use memory; `bun run ui` makes its own.
- To undo a task, discard its uncommitted edits, or use `git revert` once it is committed.
- After three failed attempts at a problem, undo that attempt, log it and move on.
- A bug counts only with a failing test or a reproduction. "Nothing found" is a good
  result: do not change working code for the sake of change.

## Tasks

Order: A1 to A4, B1 to B3, D1 to D6, A5 to A9, B4, B5, then the rest of D and C in turns.

### A. Milestone 1: flashcards and reviews work reliably

- [x] A1 (00:03) Review commit `123e791` for bugs (the changes that were uncommitted before the run).
- [x] A2 (00:10) Scheduling: ratings, first Easy, 360-day limit, retention change, early reviews,
      day boundaries, time zones and summer time.
- [x] A3 (00:17) Sessions: order, limits, new words, first look, repeated Again, unlocking Speak
      and Listen, "next two days", empty and very small libraries.
      Known: a double tap on "Show me" probably also hits "Ask me later"; ignore it for 300 ms like "Show answer".
- [x] A4 (00:17) Undo, reset and remove, including in the middle of a session, twice in a row, and
      with the same account on two devices.
      Known: FsrsService.undo replays the history at "normal" retention. At Thorough, after Good then Again, undoing a later answer gives 1 forgotten instead of 0.
- [x] A5 (02:07) Failed, slow and repeated requests; expired login; app sent to the background
      during a review and opened again.
      Known: the API client rejects on a broken JSON body and only review() is caught, so undo or loading may get stuck; leaving the review within 200 ms of the last rating drops that answer (ReviewControl cancels its timer).
- [x] A6 (02:21) Adding words and tags: duplicates, AI entries, retired entries, special
      characters, long names.
      Known: TagsPicker shows a tag as changed even if the request failed (Flashcard.svelte ignores null); Enter in the tag field does nothing while the search runs.
- [x] A7 (02:21) Library and scheduled view: paging, search, day headings, counts after changes.
      Known: day headings are not recalculated while the library stays open overnight.
- [x] A8 (02:07) Access: a second user against every endpoint; invalid and oversized input.
- [x] A9 (02:21) Safari on iOS: compare the code with that section of the technical guide.
      Known: search now runs while typing; check that a Chinese keyboard (text composition) does not search half-typed pinyin or disturb the input. The bamboo drawing and charts were never seen in Safari.

### B. Roadmap, "Later" (the user allowed these for this run)

- [x] B1 (00:25) Filter the library by tag, API and screen.
- [x] B2 (00:34) Limit a review session to chosen tags; all cards stays the default.
- [x] B3 (00:46) Turn Read, Speak or Listen on or off per card. Check due counts, unlocking and
      sessions when a skill is off.
- [x] B4 (02:50) CLI commands for the owner to correct any entry and delete AI or custom entries.
- [x] B5 (02:50) Let any user correct an AI entry: endpoint that refuses original entries, and screen.

Leave out: login rate limiting, dependency upgrades and clearing the dictionary. They need
production access or a decision.

### C. Checks against the goals, once A and B are done

Work through these in order, then section D, then start again at C1 while rounds still find
real problems. Split each into small tasks here before starting. When a full pass over C and
D finds nothing worth doing, do "Closing" early.

- [x] C1 (04:04) **No answer is ever lost or counted twice.** Test random sequences of rate, undo,
      reset, remove and failed saves, and compare the schedule with the history.
- [x] C2 (04:04) **Deletion leaves nothing behind** ("No leftovers" in concepts), for entries,
      cards, tags and users, in every order.
- [x] C3 (04:32) **Search finds the expected word first.** Try about 50 typical queries (Hanzi,
      pinyin with and without tones, English) and compare with `bun run search:snapshot`.
      Fix clear mistakes only.
- [x] C4 (04:17) **Every screen explains itself when empty, loading or failing**, and offers a way on.
      Known: offline, the Tags screen shows only a toast.
      Known: AI results do not show that a word is already in the library.
- [x] C5 (04:17) **Usable without seeing or with a keyboard:** labels, focus, contrast, reduced motion.
      Known: the pencil on library cards is 28 px, below the 44 px target.
- [x] C6 (04:32) **Important rules have tests:** go through business logic sentence by sentence and
      test what is untested. Correct sentences that are wrong.
      Known: static.test.ts ("scripts are compressed") timed out twice at 5 s while the computer was busy; make it lighter.
- [x] C7 (04:32) **Less code:** remove unused code and duplication, without changing behavior.

### D. Features derived from the goals

Start list; add better ideas at any time. Split a feature that is too big for one agent.

- [x] D1 (00:25) Library and scheduled view: filter by tag, skill, how well known, new, often
      forgotten and AI; sort by date added, due date, difficulty or pinyin. Together with B1.
- [x] D2 (00:52) Statistics screen with charts, using Apache ECharts (the user's choice), loaded only on
      that screen: reviews per day, what is coming up, how well words are known, share
      remembered per skill, growth of the library.
- [x] D3 (01:06) Gentle motivation: milestones, a weekly rhythm that forgives missed days, a small
      celebration at the end of a session. No notifications, no loss, no comparison.
- [x] D4 (01:16) Faster search: measure with `bun run api:timing` first, compare results with
      `bun run search:snapshot`, and also look at the time from typing to seeing results.
- [x] D5 (01:37) Faster app: bundle size, start, library scrolling, review transitions. Measure first.
- [x] D6 (00:34) Difficult words: find the often forgotten ones and practice only these.
- [x] D7 (02:31) Paste a Chinese text: see its words, which ones are already in the library, and add
      several at once.
- [x] D8 (03:28) Tone trainer: hear a word or a pair and choose the tones.
- [x] D9 (03:15) Word connections: on a card, show library words that share a character or sound.
- [x] D10 (02:59) Stroke order animation for characters, working without a third-party server.
- [x] D11 (03:10) Own note or memory aid per flashcard, shown with the answer.
- [x] D12 (03:15) Suggestions: useful new words made of characters the user already knows.
- [x] D13 (03:37) Export the library as a file, also for Anki.
- [x] D14 (03:46) Go over all new features together: do they fit, is navigation still simple, is
      anything doubled? Simplify.

## Closing

1. Finish or undo the current task; no half-done work stays.
2. (started 04:50) Give all commits since `123e791` to one fresh agent for a bug review; fix what is real.
3. Run `bun run verify`, update the affected documents, and complete
   `docs/overnight-features.md` with a summary of the whole night at the top. Commit.
4. Delete the timer (CronList, CronDelete).
5. Tell the user how to take over the work (`git merge overnight` in `C:\github\cipai`; the
   running server then migrates the local database, so stop it and copy `sqlite` first; afterwards run `bun install`,
   `bun run seed:generate`, `bun run cli repair pinyin` and only then `bun run cli seed phrases --update` (30 to 50 s) for the search ranks), and that an agent
   opened the real database by mistake at 00:11, only for calculations.
6. Final message: what was fixed and built, what to try on the phone, questions, and
   anything unfinished or failing.

## Snapshots

Replaced by commits. The user's last commit before the run is `123e791`.

## Questions

None yet.

## Log

Finished: closing review done, summary written, timer deleted.

- **C7** 3b366ed: same commit as above.
- **C6** 3b366ed: same commit as above.
- **C3** 3b366ed: plurals in search; docs corrected; tests 14 -> 6 s.
- **C5** 08b10c3: same commit as above.
- **C4** 08b10c3: client review: reader race, stuck character card, per-user state; focus and touch sizes.
- **C2** c895632: same commit as above.
- **C1** c895632: three bugs; migration of old data rehearsed, all rows kept; migration revoked_at.
- **D14** 8feee9e: end screen, menus, cards and settings simplified; shared parts.
- **D13** 05a7dcb: Settings > Your words; no restore of backups yet.
- **D8** d32444d: More > Train tones; judged by spoken tones, never touches schedules.
- **D12** 5318233: same commit as above.
- **D9** 5318233: own words in the character card; New words for you; migration skipped_phrases.
- **D11** 8dd2433: private note per card, searchable; migration adds a column.
- **D10** 91f76f0: hanzi-writer 3.7.3, own server; needs bun install after merging; +15 MB image.
- **B4** c8b7dad: same commit as above.
- **B5** c8b7dad: Correct button on AI cards, conflicts handled; cli entries show|correct|delete.
- **D7** 5c34c81: More > Read a text; migration known_phrases; mark words as known.
- **A6** 68b65f1: same commit as above.
- **A7** 68b65f1: same commit as above.
- **A9** 68b65f1: Chinese keyboards on Safari, tags after failed requests, long texts, day change.
- **A5** 0cc4c3f: same commit as above.
- **A8** 0cc4c3f: answers survive bad connections, login no longer ends after 7 days, access test for all routes.
- **D5** 692ab8d: library scrolling 3.1 -> 2.2 s of work on a slow phone, start code 633 -> 495 kB.
- **D4** b7c8568: expected word first 72 -> 112 of 120; 26 -> 14 ms; needs re-seeding with --update after merging.
- **D3** 6d3a94f: all derived from history, one switch turns it off.
- **D2** 218505e: ECharts 6.1.0 as a lazy chunk; numbers, forecast, levels, share remembered, growth.
- **B3** dfcfa35: per card, for new words (setting) and for all filtered words.
- **B2** a4cc6b1: same commit as above.
- **D6** a4cc6b1: limited sessions with separate counts; practice that leaves the schedule alone.
- **B1** a3c9647: same commit as above.
- **D1** a3c9647: tag chips, filter panel, sorting; reusable server filter.
- **A3** 3b9166c: same commit as above.
- **A4** 3b9166c: exact undo with a saved schedule (migration), two devices, double taps, locked skills.
- **A2** f4cf194: three scheduling bugs fixed. An agent's throwaway script opened the real database once (00:11, no data queries).
- **A1** 08064ac: four bugs fixed in tags, review and library.
