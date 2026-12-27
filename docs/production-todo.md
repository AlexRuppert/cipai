# Production to-do

Steps that a deployment needs beyond the [normal one](development.md#deployment). Tick
them when done and confirmed, and delete them after that deployment.

## Next deployment

- [ ] **Keep snapshots of the database for 30 days** instead of five. The setting in `fly.toml` is only for new volumes. Run `fly volumes list`, then
      `fly volumes update <volume-id> --snapshot-retention 30`. It applies to new snapshots; Fly charges for their storage beyond a free amount.
