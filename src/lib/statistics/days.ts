/** A calendar day as YYYY-MM-DD, so that later days compare greater. */
export type Day = string

export interface DayStart {
  day: Day
  /** The first moment of the day in the time zone of the calendar. */
  start: Date
}

const HOUR_MS = 3_600_000
const MINUTE_MS = 60_000
const DAY_MS = 24 * HOUR_MS

/** No place is further from UTC than this. */
const MAX_OFFSET_MS = 15 * HOUR_MS

export function isTimeZone(name: string): boolean {
  try {
    Intl.DateTimeFormat('en', { timeZone: name })
    return true
  } catch {
    return false
  }
}

export const shiftDay = (day: Day, days: number): Day =>
  new Date(Date.parse(day) + days * DAY_MS).toISOString().slice(0, 10)

/** Monday is 0. */
export const weekday = (day: Day): number =>
  (new Date(Date.parse(day)).getUTCDay() + 6) % 7

/**
 * Calendar days in one time zone. Days with a change to or from summer time have 23 or 25
 * hours, and in some countries such a day does not start at 0:00.
 */
export function createCalendar(timeZone: string) {
  const format = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
  const dayOf = (date: Date): Day => format.format(date)

  function startOf(day: Day): Date {
    let before = Date.parse(day) - MAX_OFFSET_MS
    let after = Date.parse(day) + MAX_OFFSET_MS
    while (after - before > MINUTE_MS) {
      const middle =
        before + Math.floor((after - before) / MINUTE_MS / 2) * MINUTE_MS
      if (dayOf(new Date(middle)) < day) before = middle
      else after = middle
    }
    return new Date(after)
  }

  /** All days from the first to the last one, both included. */
  function days(first: Day, last: Day): DayStart[] {
    const list: DayStart[] = []
    for (let day = first; day <= last; day = shiftDay(day, 1)) {
      const previous = list.at(-1)
      const guess = previous && new Date(previous.start.getTime() + DAY_MS)
      const isStart =
        guess &&
        dayOf(guess) === day &&
        dayOf(new Date(guess.getTime() - 1)) < day
      list.push({ day, start: isStart ? guess : startOf(day) })
    }
    return list
  }

  return { dayOf, startOf, days }
}
export type Calendar = ReturnType<typeof createCalendar>

/** The index of the last start that is not after the time; -1 if all are. */
export function indexOfDay<T extends string | number>(
  starts: T[],
  time: T,
): number {
  let low = 0
  let high = starts.length
  while (low < high) {
    const middle = (low + high) >> 1
    if (starts[middle]! <= time) low = middle + 1
    else high = middle
  }
  return low - 1
}
