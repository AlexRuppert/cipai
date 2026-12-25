import { format, subDays } from 'date-fns'
import { describeLevel, HIGHEST_LEVEL, withShare } from './reading'
import type { TextOrigin } from './text-origin'

/** Every condition that is set must be met. `{}` lets all texts through. */
export interface TextFilter {
  /** Rough HSK levels, any of them. */
  levels?: number[]
  /** Indexes of `SHARES`, any of them. */
  shares?: number[]
  origin?: TextOrigin
  progress?: Progress
  /** Days as `yyyy-MM-dd`, each included. */
  from?: string
  to?: string
}

export const Progresses = ['unfinished', 'finished'] as const
type Progress = (typeof Progresses)[number]

export const ORIGIN_LABELS: Record<TextOrigin, string> = {
  user: 'My own',
  ai: 'Written by AI',
}
export const PROGRESS_LABELS: Record<Progress, string> = {
  unfinished: 'Not finished',
  finished: 'Finished',
}

export const TextSorts = ['date', 'known', 'level'] as const
export type TextSort = (typeof TextSorts)[number]
export const TEXT_SORT_LABELS: Record<TextSort, string> = {
  date: 'Newest first',
  known: 'Most known first',
  level: 'Lowest level first',
}

export const LEVELS = Array.from({ length: HIGHEST_LEVEL }, (_, i) => i + 1)

/** How much is known, in percent. From about 95% on, a text can be read without help. */
export const SHARES = [
  { label: 'Under 50%', min: 0, max: 49 },
  { label: '50–79%', min: 50, max: 79 },
  { label: '80–94%', min: 80, max: 94 },
  { label: '95% or more', min: 95, max: 100 },
]

/** Days including today. */
export const PERIODS = [7, 30]

const day = (date: Date) => format(date, 'yyyy-MM-dd')
export const startOfPeriod = (days: number, now = new Date()) =>
  day(subDays(now, days - 1))

interface MeasuredText {
  level: number | null
  amounts: { known: number; learning: number; new: number }
  origin: TextOrigin
  isFinished: boolean
  createdAt: Date | null
  updatedAt: Date
}

/** When it was added, or last changed if that was not stored yet. */
export const addedAt = (text: Pick<MeasuredText, 'createdAt' | 'updatedAt'>) =>
  text.createdAt ?? text.updatedAt

export function matchesTextFilter(
  text: MeasuredText,
  { levels, shares, origin, progress, from, to }: TextFilter,
): boolean {
  if (origin && text.origin !== origin) return false
  if (progress && text.isFinished !== (progress === 'finished')) return false
  if (levels?.length && !levels.includes(text.level ?? 0)) return false
  if (shares?.length) {
    const { total, percent } = withShare(text.amounts)
    const isIn = (index: number) =>
      percent >= SHARES[index]!.min && percent <= SHARES[index]!.max
    if (!total || !shares.some(isIn)) return false
  }
  const added = day(addedAt(text))
  return (!from || added >= from) && (!to || added <= to)
}

/** `texts` come with the newest first, which also decides between equal ones. */
export function sortTexts<T extends Pick<MeasuredText, 'level' | 'amounts'>>(
  texts: T[],
  sort: TextSort,
): T[] {
  if (sort === 'date') return texts
  const order =
    sort === 'known'
      ? (text: T) => -withShare(text.amounts).percent
      : (text: T) => text.level ?? Infinity // too short to have one
  return texts
    .map((text) => ({ text, order: order(text) }))
    .toSorted((a, b) => (a.order === b.order ? 0 : a.order - b.order))
    .map(({ text }) => text)
}

/** The filter without conditions that are off, so that `{}` means none. */
export const changeTextFilter = (
  filter: TextFilter,
  patch: TextFilter,
): TextFilter =>
  Object.fromEntries(
    Object.entries({ ...filter, ...patch }).filter(
      ([, value]) => value?.length,
    ),
  )

export function toggleIn(
  filter: TextFilter,
  key: 'levels' | 'shares',
  item: number,
): TextFilter {
  const list = filter[key] ?? []
  return changeTextFilter(filter, {
    [key]: list.includes(item)
      ? list.filter((other) => other !== item)
      : [...list, item].toSorted((a, b) => a - b),
  })
}

export const isTextFiltered = (filter: TextFilter) =>
  Object.keys(filter).length > 0

const shortDay = (value: string) => format(`${value}T00:00`, 'd MMM yyyy')

/** The conditions, each with what is left without it. */
export function describeTextFilter(
  filter: TextFilter,
): { label: string; without: TextFilter }[] {
  const { levels = [], shares = [], origin, progress, from, to } = filter
  const dates =
    from && to
      ? `${shortDay(from)} – ${shortDay(to)}`
      : from
        ? `Since ${shortDay(from)}`
        : to && `Until ${shortDay(to)}`
  return [
    ...(origin
      ? [
          {
            label: ORIGIN_LABELS[origin],
            without: changeTextFilter(filter, { origin: undefined }),
          },
        ]
      : []),
    ...(progress
      ? [
          {
            label: PROGRESS_LABELS[progress],
            without: changeTextFilter(filter, { progress: undefined }),
          },
        ]
      : []),
    ...levels.map((level) => ({
      label: describeLevel(level),
      without: toggleIn(filter, 'levels', level),
    })),
    ...shares.map((share) => ({
      label: `${SHARES[share]!.label} known`,
      without: toggleIn(filter, 'shares', share),
    })),
    ...(dates
      ? [
          {
            label: dates,
            without: changeTextFilter(filter, { from: '', to: '' }),
          },
        ]
      : []),
  ]
}
