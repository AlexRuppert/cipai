# Production to-do

Steps that a deployment needs beyond the [normal one](development.md#deployment). Tick
them when done and confirmed, and delete them after that deployment.

## Next deployment

- [ ] After deploying, run `bun ./cli repair pinyin` in `/app` once more. It should remove
      the unused duplicates 绿 (`lu54`) and 绿茶婊 (`lu54cha2biao3`).
