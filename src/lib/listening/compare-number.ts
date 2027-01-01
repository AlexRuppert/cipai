// Shows which digits of a number were misheard, instead of calling all of it wrong.
import { KIND_NAMES, type SpokenNumber } from './numbers'

/** One place of a number, in what was typed and in what is right. */
export interface DigitColumn {
  /** Undefined if it is missing. */
  typed?: string
  /** Undefined if it is too much. */
  right?: string
  isRight: boolean
  /** Whether a gap follows, as between thousands. */
  isGroupEnd: boolean
}

type Column = Omit<DigitColumn, 'isGroupEnd'>

/** The fewest changes that make one from the other, so that a missing digit does not spoil those after it. */
function align(typed: string, right: string): Column[] {
  const costs = Array.from({ length: typed.length + 1 }, (_, i) =>
    Array.from(
      { length: right.length + 1 },
      (_, j) => (i ? 0 : j) + (j ? 0 : i),
    ),
  )
  const swap = (i: number, j: number) =>
    costs[i - 1]![j - 1]! + (typed[i - 1] === right[j - 1] ? 0 : 1)
  for (let i = 1; i <= typed.length; i++)
    for (let j = 1; j <= right.length; j++)
      costs[i]![j] = Math.min(
        swap(i, j),
        costs[i - 1]![j]! + 1,
        costs[i]![j - 1]! + 1,
      )
  const columns: Column[] = []
  let [i, j] = [typed.length, right.length]
  while (i || j) {
    const cost = costs[i]![j]!
    // rather another digit than one too much and one missing
    if (i && j && cost === swap(i, j)) {
      const [a, b] = [typed[--i]!, right[--j]!]
      columns.unshift({ typed: a, right: b, isRight: a === b })
    } else if (i && cost === costs[i - 1]![j]! + 1)
      columns.unshift({ typed: typed[--i]!, isRight: false })
    else columns.unshift({ right: right[--j]!, isRight: false })
  }
  return columns
}

/** Without the zeros that do not matter, each part as it is usually written. */
function toParts(text: string, kind: SpokenNumber['kind']): string[] {
  const { separator } = KIND_NAMES[kind]
  if (!separator)
    return [kind === 'phone' ? text : text.replace(/^0+(?=\d)/, '')]
  const [first = '', second = ''] = text.split(separator)
  const whole = first.replace(/^0+(?=\d)/, '')
  const rest =
    kind === 'price'
      ? second.replace(/0+$/, '')
      : kind === 'time'
        ? second && second.padStart(2, '0')
        : second.replace(/^0+(?=\d)/, '')
  return rest ? [whole, rest] : [whole]
}

function compareWith(
  typed: string,
  right: string,
  kind: SpokenNumber['kind'],
): Column[] {
  const { separator } = KIND_NAMES[kind]
  const [mine, others] = [toParts(typed, kind), toParts(right, kind)]
  const columns = align(mine[0]!, others[0]!)
  if (!mine[1] && !others[1]) return columns
  return [
    ...columns,
    {
      typed: mine[1] && separator,
      right: others[1] && separator,
      isRight: !!mine[1] && !!others[1],
    },
    ...align(mine[1] ?? '', others[1] ?? ''),
  ]
}

const mistakesIn = (columns: readonly Column[]) =>
  columns.filter(({ isRight }) => !isRight).length

/** With the way to write the number that is nearest to what was typed. */
export function compareNumber(
  typed: string,
  number: Pick<SpokenNumber, 'kind' | 'answers'>,
): DigitColumn[] {
  const { kind, answers } = number
  const nearest = answers
    .map((answer) => compareWith(typed, answer, kind))
    .reduce((best, other) =>
      mistakesIn(other) < mistakesIn(best) ? other : best,
    )
  const length = nearest.filter(({ right }) => right).length
  let place = 0
  return nearest.map((column) => {
    if (column.right) place += 1
    const isGroupEnd =
      !!column.right &&
      place < length &&
      (kind === 'phone'
        ? place === 3 || place === 7
        : !KIND_NAMES[kind].separator && (length - place) % 3 === 0)
    return { ...column, isGroupEnd }
  })
}

/** For the heading, such as "one digit is different". */
export function describeMistakes(columns: readonly DigitColumn[]): string {
  // a separator is no digit
  const wrong = columns.filter(
    ({ typed, right, isRight }) => !isRight && /\d/.test(typed ?? right ?? ''),
  )
  const count = (isIt: (column: DigitColumn) => boolean) =>
    wrong.filter(isIt).length
  const missing = count(({ typed }) => !typed)
  const extra = count(({ right }) => !right)
  const amount =
    wrong.length === 1 ? 'One digit is' : `${wrong.length} digits are`
  if (missing === wrong.length) return `${amount} missing`
  if (extra === wrong.length) return `${amount} too much`
  return `${amount} different`
}

/** For those who do not see the columns. */
export const spellMistakes = (columns: readonly DigitColumn[]): string =>
  columns
    .flatMap(({ typed, right, isRight }, index) =>
      isRight
        ? []
        : `Place ${index + 1}: ${typed ?? 'nothing'} instead of ${right ?? 'nothing'}`,
    )
    .join('. ')
