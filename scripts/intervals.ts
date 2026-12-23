// Shows how the app would schedule one answer that is reviewed whenever it is due, at every
// retention level: `bun run intervals good good again good`. Uses no real data.
import '@/test/preload' // must stay first: selects the in-memory database
import { RETENTION, RetentionLevels } from '@/lib/settings/user-settings'
import type { FsrsRating } from '@/server/db/schema'
import { formatInterval } from '@/lib/flashcard/review'

const { FsrsService } = await import('@/server/api/fsrs/fsrs.service')

const RATINGS: string[] = ['again', 'good', 'easy'] satisfies FsrsRating[]
const ratings = Bun.argv.slice(2)
if (!ratings.length || ratings.some((rating) => !RATINGS.includes(rating))) {
  console.error(`Usage: bun run intervals <${RATINGS.join('|')}>...`)
  process.exit(1)
}

for (const level of RetentionLevels) {
  let now = new Date()
  let row: Parameters<typeof FsrsService.schedule>[0] = {
    id: 1,
    direction: 'hanzi_to_meaning',
    isActive: true,
    due: now,
    stability: 0,
    stabilityFast: 0,
    difficulty: 0,
    scheduledDays: 0,
    learningSteps: 0,
    reps: 0,
    lapses: 0,
    state: 'new',
    lastReview: null,
  }
  const steps = ratings.map((rating) => {
    const { schedule } = FsrsService.schedule(
      row,
      rating as FsrsRating,
      now,
      level,
    )
    row = { ...row, ...schedule }
    now = schedule.due
    return `${rating} ${formatInterval(schedule.scheduledDays)} (${schedule.state})`
  })
  console.log(`${level} ${RETENTION[level] * 100}%: ${steps.join(', ')}`)
}
