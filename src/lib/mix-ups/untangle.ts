// A round about one confused pair: what differs, and quick questions that switch between the two.
import { realParts } from '../characters/parts'
import { tokenizeChinese } from '../dictionary/pinyin'
import { areAlike, shareMeaning } from '../dictionary/synonyms'
import type { Explanation } from '../dictionary/explanation'
import { meaningOf, splitExample } from '../flashcard/introduction'
import { soundOf } from '../tones/training'
import { shuffle } from '../training/certainty'
import { isToldApart, openMixUps, type MixUps } from './mix-ups'

export interface PairWord {
  charText: string
  pinyinText: string
  definitions?: string[]
  explanation?: Explanation | null
  example?: {
    charText: string
    pinyinText: string
    translation?: string | null
  } | null
}
export type Pair<T = PairWord> = readonly [T, T]

export const QUESTIONS = 6

/**
 * Chooses the word for a meaning, a sound, pinyin or a gap in its example, or the meaning for the word.
 */
export type UntangleKind = 'word' | 'hear' | 'read' | 'gap' | 'meaning'
export interface UntangleQuestion {
  kind: UntangleKind
  /** Which one of the pair is right. */
  right: 0 | 1
  /** The places in the pair, as the answers are shown. */
  options: (0 | 1)[]
}

const letters = ({ pinyinText }: PairWord) =>
  pinyinText.toLowerCase().replaceAll(/\s/g, '')

/** What differs in one of the two, by the index of its characters. */
export function differentChars([a, b]: Pair): [number[], number[]] {
  const [own, other] = [a, b].map(({ charText, pinyinText }) =>
    tokenizeChinese(charText, pinyinText),
  )
  type Tokens = NonNullable<typeof own>
  const find = (tokens: Tokens, others: Tokens) =>
    tokens.flatMap(({ char, pinyin }, index) => {
      const isSame =
        tokens.length === others.length
          ? others[index]!.char === char && others[index]!.pinyin === pinyin
          : others.some((token) => token.char === char)
      return isSame ? [] : [index]
    })
  return [find(own!, other!), find(other!, own!)]
}

/** The only character that differs in each of the two, whose parts are worth comparing. */
export function differentPair(pair: Pair): [string, string] | null {
  const [a, b] = differentChars(pair)
  if (a.length !== 1 || b.length !== 1) return null
  const [one, other] = [pair[0].charText[a[0]!]!, pair[1].charText[b[0]!]!]
  return one === other ? null : [one, other]
}

/** The parts of two characters, and whether only one of them has the part. Null if that says nothing. */
export function compareParts<T extends { char: string }>(
  one: readonly T[],
  other: readonly T[],
): [(T & { isOnlyHere: boolean })[], (T & { isOnlyHere: boolean })[]] | null {
  const usable = (parts: readonly T[]) => {
    const real = new Set(realParts(parts.map(({ char }) => char)))
    return parts.filter(({ char }) => real.has(char))
  }
  const [a, b] = [usable(one), usable(other)]
  // a single part is the character itself, or lacks what the dictionary cannot name
  if (a.length < 2 && b.length < 2) return null
  if (!a.length || !b.length) return null
  const mark = (parts: T[], others: T[]) =>
    parts.map((part) => ({
      ...part,
      isOnlyHere: !others.some(({ char }) => char === part.char),
    }))
  return [mark(a, b), mark(b, a)]
}

/** What can be asked with one of the two as the right answer. */
function kindsFor(pair: Pair, right: 0 | 1, canHear: boolean): UntangleKind[] {
  const word = pair[right]
  const other = pair[right ? 0 : 1]
  const hasMeanings =
    !!meaningOf(word) &&
    !!meaningOf(other) &&
    meaningOf(word) !== meaningOf(other) &&
    !shareMeaning(word.definitions ?? [], other.definitions ?? [])
  const isReadApart = letters(word) !== letters(other)
  const [own, others] = [soundOf(word), soundOf(other)]
  const withoutTones = (text: string) => text.replaceAll(/\d/g, '')
  const isHeardApart =
    withoutTones(letters(word)) !== withoutTones(letters(other)) ||
    (own !== null && others !== null && own !== others)
  const canFill =
    hasMeanings &&
    !areAlike(word.charText, other.charText) &&
    !!word.example?.translation &&
    !word.example.charText.includes(other.charText) &&
    !!splitExample(word)
  return [
    ...(hasMeanings ? (['word', 'meaning'] as const) : []),
    ...(canHear && isHeardApart
      ? (['hear'] as const)
      : isReadApart
        ? (['read'] as const)
        : []),
    ...(canFill ? (['gap'] as const) : []),
  ]
}

/** Whether there is anything to ask about each of the two. */
export const canUntangle = (pair: Pair) =>
  ([0, 1] as const).every((right) => kindsFor(pair, right, false).length > 0)

/** Both are asked equally often and never more than twice in a row. Empty if one cannot be asked. */
export function planUntangle(
  pair: Pair,
  {
    canHear = false,
    random = Math.random,
  }: { canHear?: boolean; random?: () => number } = {},
): UntangleQuestion[] {
  const kindsOf = ([0, 1] as const).map((right) =>
    shuffle(kindsFor(pair, right, canHear), random),
  )
  if (kindsOf.some((kinds) => !kinds.length)) return []
  const targets = Array.from({ length: QUESTIONS / 2 }, () =>
    shuffle<0 | 1>([0, 1], random),
  ).flat()
  let last: UntangleKind | undefined
  return targets.map((right) => {
    const kinds = kindsOf[right]!
    const kind = kinds.find((other) => other !== last) ?? kinds[0]!
    // it comes again only after the others
    kinds.push(...kinds.splice(kinds.indexOf(kind), 1))
    last = kind
    return { kind, right, options: shuffle<0 | 1>([0, 1], random) }
  })
}

/**
 * The mix-ups in the order in which they need a round: first those not told apart today, as only
 * another day solves them, then those confused most often, then the latest.
 */
export function pairsToUntangle(mixUps: MixUps, today: string): string[] {
  const mistakes = (key: string) =>
    mixUps[key]!.filter(({ isRight }) => !isRight).length
  return openMixUps(mixUps).toSorted(
    (a, b) =>
      Number(isToldApart(mixUps[a], today)) -
        Number(isToldApart(mixUps[b], today)) || mistakes(b) - mistakes(a),
  )
}
