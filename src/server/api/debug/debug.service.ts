import { isTestAccount } from '@/seeding/test-library'
import { advanceSchedules } from '@/server/admin/management'

const DAY = 86_400_000

export abstract class DebugService {
  static isEnabled() {
    return process.env.DEBUG_TOOLS === '1'
  }

  /** Only the test account may be overwritten with the test library. */
  static canRestore(userId: string) {
    return DebugService.isEnabled() && isTestAccount(userId)
  }

  /** Lets days pass; 0 changes nothing and only returns the resulting schedule. */
  static advance(userId: string, days: number) {
    const now = Date.now()
    const due = advanceSchedules(userId, days)
      .filter((row) => row.isActive && !row.isLocked)
      .map((row) => row.due.getTime())
    const next = due.find((time) => time > now)
    return {
      dueNow: due.filter((time) => time <= now).length,
      nextDueInDays: next === undefined ? null : (next - now) / DAY,
    }
  }

  /** Lets time pass until the next answer that is not due yet becomes due. */
  static advanceToNextDue(userId: string) {
    const { nextDueInDays } = DebugService.advance(userId, 0)
    // one second more, so that rounding cannot leave it just ahead
    return DebugService.advance(
      userId,
      nextDueInDays === null ? 0 : nextDueInDays + 1000 / DAY,
    )
  }
}
