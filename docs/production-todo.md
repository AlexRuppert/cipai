# Production to-do

Steps that a deployment needs beyond the [normal one](development.md#deployment). Tick
them when done and confirmed, and delete them after that deployment.

## Next deployment

- [ ] **Bring the dictionary to its new edition,** with right readings, meanings, measure words, HSK levels and parts of characters, and with
      examples and parts of speech. What stays is in
      [dictionary data](dictionary-data.md#existing-databases).
      1. Before deploying, run `fly volumes list`, then `fly volumes snapshots create <volume-id>`.
      2. Deploy, and open the app so that its machine runs.
      3. Run `fly ssh console`, and there `cd /app && bun ./cli seed dictionary --update`. It may take a few minutes, in which the app can be slow. If it is interrupted,
         run it again. It ends with the number of changed words and names those that only stay because something uses them.
