# Production to-do

Steps that a deployment needs beyond the [normal one](development.md#deployment). Tick
them when done and confirmed, and delete them after that deployment.

## Next deployment

- [ ] Before deploying, take a snapshot: `fly volumes snapshots create <volume-id>`.
      The pending migrations rebuild the tables with schedules and review history.
      One adds a table for words marked as known, one for the texts of the reader (and then more columns and a table for their words), another one for suggestions answered with "Not now". One adds the column `note` to the flashcards. One adds the column `schedule_before` to the history, and one `revoked_at` to the schedules; no data is changed. Two only add an index. Answers
      saved before the deployment cannot be undone, so do not deploy during a review.
- [ ] Build and deploy (`bun run build`, then `fly deploy`, or the "Fly Deploy" workflow).
- [ ] In `fly ssh console`, in `/app`, run `bun ./cli repair pinyin`. Do this **before**
      any re-seeding of phrases, which would otherwise add duplicates. Note any entries it
      lists as unchanged.
- [ ] After that, run `bun ./cli seed phrases --update` there (up to a minute on a desktop). It stores the
      new frequency ranks, without which search orders words less well. Flashcards,
      AI entries and corrected definitions stay as they are.
- [ ] There, run `bun ./cli db check`: it should report no orphaned rows.
- [ ] Confirm that `fly secrets list` has no `TEST_USERNAME` or `TEST_PASSWORD`.
- [ ] Decide whether `DEBUG_TOOLS` stays on in [fly.toml](../fly.toml). It lets every user
      skip time on their own cards, without undo.
- [ ] Search for "lvyou" and open a card with ü, such as 女儿: it shows "nǚ'ér".
