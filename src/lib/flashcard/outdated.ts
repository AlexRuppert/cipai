import { isSameDay } from 'date-fns'

const OUTDATED_MS = 30 * 60_000

/** Whether what was loaded then should be loaded again when the user comes back. */
export const isOutdated = (loadedAt: Date, now = new Date()) =>
  now.getTime() - loadedAt.getTime() > OUTDATED_MS || !isSameDay(loadedAt, now)
