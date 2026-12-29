// What the user confused: words or characters by their Hanzi, and tones such as "2-4".

/** One choice between the two of a pair. */
export interface PairAnswer {
  /** On the clock of the user: 2026-12-27. */
  day: string
  /** The right answer. If it was not chosen, the other one was. */
  asked: string
  isRight: boolean
}

/** By `pairKey`, the latest answer at the end. A pair is here once it was confused. */
export type MixUps = Readonly<Record<string, readonly PairAnswer[]>>

/** Enough to tell the state: between two mistakes, only few right answers are kept. */
export const KEPT_ANSWERS = 10
const MIN_MISTAKES = 2
/** On so many different days in a row, a pair must be told apart to be solved. */
const GOOD_DAYS = 2

/** Of one side of a pair. */
export const PAIR_TEXT = '[^|\\s]{1,12}'
const IS_PAIR = new RegExp(`^${PAIR_TEXT}\\|${PAIR_TEXT}$`)

export const pairKey = (a: string, b: string) => [a, b].toSorted().join('|')
export const pairOf = (key: string) => key.split('|') as [string, string]

/** Whether it is about words or characters instead of tones. */
export const isAboutWords = (key: string) =>
  pairOf(key).every((text) => /\p{Script=Han}/u.test(text))

const isAnswer = (value: unknown): value is PairAnswer =>
  typeof value === 'object' &&
  value !== null &&
  'day' in value &&
  typeof value.day === 'string' &&
  /^\d{4}-\d\d-\d\d$/.test(value.day) &&
  'asked' in value &&
  typeof value.asked === 'string' &&
  'isRight' in value &&
  typeof value.isRight === 'boolean'

/** Whatever was stored, the result is usable. */
export function parseMixUps(saved: unknown): MixUps {
  if (typeof saved !== 'object' || saved === null) return {}
  return Object.fromEntries(
    Object.entries(saved).flatMap(([key, answers]) => {
      const usable = Array.isArray(answers) ? answers.filter(isAnswer) : []
      return IS_PAIR.test(key) && usable.length ? [[key, usable]] : []
    }),
  )
}

const daysToldApart = (answers: readonly PairAnswer[]) =>
  new Set(
    answers
      .slice(answers.findLastIndex(({ isRight }) => !isRight) + 1)
      .map(({ day }) => day),
  )

/** Whether the two were told apart on this day, after the last mistake. */
export const isToldApart = (
  answers: readonly PairAnswer[] = [],
  day: string,
): boolean => daysToldApart(answers).has(day)

/**
 * A mix-up, or a single mistake that may have been a guess. Null if it was one, or once a mix-up
 * is solved.
 */
export function stateOf(
  answers: readonly PairAnswer[] = [],
): 'mix-up' | 'once' | null {
  const mistakes = answers.filter(({ isRight }) => !isRight).length
  const { size } = daysToldApart(answers)
  if (mistakes >= MIN_MISTAKES) return size < GOOD_DAYS ? 'mix-up' : null
  return mistakes && !size ? 'once' : null
}

export interface Choice {
  /** The right answer. */
  asked: string
  chosen: string
  /** What else could be chosen. */
  offered: readonly string[]
  day: string
}

/**
 * A wrong choice is remembered. A right one only says something about the pairs that were
 * confused before and offered now.
 */
export function addChoice(
  mixUps: MixUps,
  { asked, chosen, offered, day }: Choice,
): MixUps {
  const isRight = asked === chosen
  const keys = (isRight ? offered : [chosen])
    .filter((other) => other !== asked)
    .map((other) => pairKey(asked, other))
    .filter((key) =>
      isRight
        ? stateOf(mixUps[key]) && !isToldApart(mixUps[key], day)
        : IS_PAIR.test(key),
    )
  if (!keys.length) return mixUps
  const changed = [...new Set(keys)].map((key) => [
    key,
    [...(mixUps[key] ?? []), { day, asked, isRight }].slice(-KEPT_ANSWERS),
  ])
  return { ...mixUps, ...Object.fromEntries(changed) }
}

/** The mix-ups with words or characters, the latest first. */
export const openMixUps = (mixUps: MixUps): string[] =>
  Object.entries(mixUps)
    .filter(
      ([key, answers]) => isAboutWords(key) && stateOf(answers) === 'mix-up',
    )
    .toSorted(([, a], [, b]) => b.at(-1)!.day.localeCompare(a.at(-1)!.day))
    .map(([key]) => key)

/** What to offer as a wrong answer for each text: its mix-ups, then what was chosen once. */
export function confusedTexts(mixUps: MixUps): (text: string) => string[] {
  const found = new Map<string, Record<'mix-up' | 'once', string[]>>()
  for (const [key, answers] of Object.entries(mixUps)) {
    const state = stateOf(answers)
    if (!state) continue
    const [a, b] = pairOf(key)
    for (const [text, other] of [
      [a, b],
      [b, a],
    ] as const) {
      const entry = found.get(text) ?? { 'mix-up': [], once: [] }
      entry[state].push(other)
      found.set(text, entry)
    }
  }
  return (text) => {
    const entry = found.get(text)
    return entry ? [...entry['mix-up'], ...entry.once] : []
  }
}

/** Those that were confused come before the others. */
export const confusedFirst = (
  confused: readonly string[],
  others: readonly string[],
): string[] => [...new Set([...confused, ...others])]
