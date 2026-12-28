import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
import { mainDefinitions } from '../characters/overview'
import {
  writtenTones,
  withTones,
  type Tone,
  type TonedWord,
} from '../tones/tones'
import { drawAll } from '../training/certainty'
import type { ReviewItem } from './review'

/** What the server chose to introduce one new word with. */
export type Introduction = FlashcardDto.Output.Introductions[number]

/** A small question about a new word, which is not rated. */
export type Try =
  | { kind: 'meaning' | 'tones'; right: string; wrong: string[] }
  /** Finds the character among some that look alike. */
  | { kind: 'find'; right: string; wrong: string[] }
  /** Puts the character together from its parts. */
  | { kind: 'build'; right: string; parts: string[]; wrong: string[] }

const MEANINGS_SHOWN = 2
/** Longer entries are sentences, whose tones nobody can choose at a glance. */
const MAX_SYLLABLES = 4
const TONES: Tone[] = [1, 2, 3, 4]

/** "(dialect) to hide oneself" is nothing to learn about 猫 at first. */
const RARE =
  /^\((dialect|coll|slang|old|archaic|literary|classical|internet)\b/i

export function meaningOf(definitions: string[]): string {
  const usual = definitions.filter((text) => !RARE.test(text))
  return mainDefinitions(usual.length ? usual : definitions)
    .slice(0, MEANINGS_SHOWN)
    .join('; ')
}

/** The questions for a new word, from easy to hard. Those that cannot be asked are left out. */
export function triesFor(
  { flashcard: { phrase }, introduction }: ReviewItem,
  random: () => number = Math.random,
): Try[] {
  const { wrongMeanings = [], characters = [] } = introduction ?? {}
  const tones = toneOptions(phrase, random)
  return [
    ...(wrongMeanings.length
      ? [
          {
            kind: 'meaning' as const,
            right: meaningOf(phrase.definitions ?? []),
            wrong: wrongMeanings.map(meaningOf),
          },
        ]
      : []),
    ...characters.flatMap(({ char, parts, wrongParts, lookalikes }): Try[] => {
      if (wrongParts.length)
        return [
          {
            kind: 'build',
            right: char,
            parts: parts.map((part) => part.char),
            wrong: wrongParts,
          },
        ]
      return lookalikes.length
        ? [{ kind: 'find', right: char, wrong: lookalikes }]
        : []
    }),
    ...(tones ? [{ kind: 'tones' as const, ...tones }] : []),
  ]
}

/**
 * The pinyin of a word, and the same syllables with other tones. Two syllables change
 * independently of each other: if each wrong one differed from the right one in a single
 * tone, the right one would be the one most like the others.
 */
export function toneOptions(
  word: TonedWord,
  random: () => number = Math.random,
): { right: string; wrong: string[] } | null {
  const tones = writtenTones(word)
  if (!tones || tones.length > MAX_SYLLABLES) return null
  const chars = [...word.charText]
  const places = tones.flatMap((tone, place) => {
    if (tone === 5) return []
    // spoken with other tones than written, so that those would not be wrong
    if (tones.length > 1 && '一不'.includes(chars[place]!)) return []
    const spoken = tone === 3 && tones[place + 1] === 3 ? 2 : tone
    return [{ place, others: TONES.filter((t) => t !== tone && t !== spoken) }]
  })
  const [first, second] = drawAll(places, random)
  if (!first) return null

  const write = (changes: [place: number, tone: Tone][]) => {
    const changed = [...tones]
    for (const [place, tone] of changes) changed[place] = tone
    return withTones(word.pinyinText, changed)
  }
  const right = write([])
  if (!second)
    return { right, wrong: first.others.map((t) => write([[first.place, t]])) }
  const [a, b] = [first, second].map(({ place, others }): [number, Tone] => [
    place,
    drawAll(others, random).next().value!,
  ])
  return { right, wrong: [write([a!]), write([b!]), write([a!, b!])] }
}
