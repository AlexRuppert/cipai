import type { FlashcardDto } from '@/server/api/flashcards/flashcards.schema'
import type { Choice } from '../mix-ups/mix-ups'
import type { Explanation } from '../dictionary/explanation'
import { mainMeanings } from '../dictionary/meanings'
import {
  writtenTones,
  withTones,
  type Tone,
  type TonedWord,
} from '../tones/tones'
import { drawAll, shuffle } from '../training/certainty'
import type { ReviewItem } from './review'

/** What the server chose to introduce one new word with. */
export type Introduction = FlashcardDto.Output.Introductions[number]

/** A small question about a word, which is not rated. */
export type Try =
  | { kind: 'meaning' | 'tones'; right: string; wrong: string[] }
  /** Chooses the Hanzi of the word: from the meaning, the sound or an example sentence. */
  | { kind: 'word' | 'hear' | 'gap'; right: string; wrong: string[] }
  /** Finds the character among some that look alike. */
  | { kind: 'find'; right: string; wrong: string[] }
  /** Puts the character together from its parts. */
  | { kind: 'build'; right: string; parts: string[]; wrong: string[] }
  /** Puts the word together from its characters, in order. */
  | { kind: 'order'; right: string; wrong: string[] }

export interface TryOptions {
  /** Whether a word can be asked by its sound alone. */
  canHear?: boolean
  random?: () => number
}

/** With the right one, as many as fit in two rows. */
const MAX_TILES = 6
const MAX_WRONG_TILES = 3
const MAX_TRIES = 4
const MEANINGS_SHOWN = 2
/** Longer entries are sentences, whose tones nobody can choose at a glance. */
const MAX_SYLLABLES = 4
const TONES: Tone[] = [1, 2, 3, 4]

/** "(dialect) to hide oneself" is nothing to learn about 猫 at first. */
const RARE =
  /^\((dialect|coll|slang|old|archaic|literary|classical|internet)\b/i

export function meaningOf({
  definitions,
  explanation,
}: {
  definitions?: string[]
  explanation?: Explanation | null
}): string {
  const all = definitions ?? []
  const usual = all.filter((text) => !RARE.test(text))
  return mainMeanings({
    definitions: usual.length ? usual : all,
    explanation,
  })
    .slice(0, MEANINGS_SHOWN)
    .join('; ')
}

const isHanzi = (text: string) => /^\p{Script=Han}+$/u.test(text)

/**
 * Which words or characters were told apart or confused by choosing this answer. Null for questions
 * about tones or parts, and those with several tiles.
 */
export function choiceOf(
  { flashcard: { phrase }, introduction }: ReviewItem,
  question: Try,
  option: string,
): Omit<Choice, 'day'> | null {
  const { kind, right, wrong } = question
  if (kind === 'tones' || kind === 'build' || kind === 'order') return null
  if (kind !== 'meaning')
    return { asked: right, chosen: option, offered: wrong }
  // each wrong meaning is the one of a word, in the same order
  const offered = (introduction?.wrongWords ?? []).map((word) => word.charText)
  const asked = phrase.charText
  const chosen = option === right ? asked : offered[wrong.indexOf(option)]
  return chosen === undefined ? null : { asked, chosen, offered }
}

/** What stands before and after the word in its example, or null if there is no single gap. */
export function splitExample({
  charText,
  example,
}: {
  charText: string
  example?: { charText: string } | null
}): [string, string] | null {
  const parts = example?.charText.split(charText) ?? []
  const [before, after] = parts
  // a sentence that is nothing but the word would have nothing to go by
  if (parts.length !== 2 || !/\p{Script=Han}/u.test(before! + after!))
    return null
  return [before!, after!]
}

/** Every question that can be asked about a word. */
function questionsFor(
  { flashcard: { phrase }, introduction }: ReviewItem,
  { canHear = false, random = Math.random }: TryOptions,
) {
  const { wrongWords = [], characters = [] } = introduction ?? {}
  const { charText } = phrase
  const hasWrong = wrongWords.length > 0
  const wrongTexts = wrongWords.map((word) => word.charText)
  const hasDefinition = !!meaningOf(phrase)
  const chooseWord = (kind: 'word' | 'hear' | 'gap', isPossible: boolean) =>
    hasWrong && isPossible && isHanzi(charText)
      ? { kind, right: charText, wrong: wrongTexts }
      : null
  const sentence = phrase.example?.charText ?? ''
  const tones = toneOptions(phrase, random)
  return {
    meaning:
      hasWrong && hasDefinition
        ? {
            kind: 'meaning' as const,
            right: meaningOf(phrase),
            wrong: wrongWords.map(meaningOf),
          }
        : null,
    word: chooseWord('word', hasDefinition),
    hear: chooseWord('hear', canHear),
    gap: chooseWord(
      'gap',
      !!splitExample(phrase) &&
        !wrongTexts.some((text) => sentence.includes(text)),
    ),
    characters: characters.flatMap(askCharacter),
    order: hasDefinition ? askOrder(charText, wrongTexts, random) : null,
    tones: tones && { kind: 'tones' as const, ...tones },
  }
}

function askCharacter({
  char,
  parts,
  wrongParts,
  lookalikes,
}: Introduction['characters'][number]): Try[] {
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
}

function askOrder(
  charText: string,
  others: string[],
  random: () => number,
): Try | null {
  const chars = [...charText]
  if (
    chars.length < 2 ||
    chars.length > MAX_SYLLABLES ||
    new Set(chars).size < chars.length ||
    !isHanzi(charText)
  )
    return null
  const wrong = shuffle(
    [...new Set(others.join(''))].filter(
      (char) => isHanzi(char) && !chars.includes(char),
    ),
    random,
  ).slice(0, Math.min(MAX_WRONG_TILES, MAX_TILES - chars.length))
  return wrong.length ? { kind: 'order', right: charText, wrong } : null
}

const oneOf = (random: () => number, ...questions: (Try | null)[]): Try[] => {
  const possible = questions.filter((question) => question !== null)
  return [...drawAll(possible, random)].slice(0, 1)
}

/** A guess before the first look, if the user has met every character of a new word. */
export function guessFor(item: ReviewItem): Try | null {
  const { length } = [...item.flashcard.phrase.charText]
  if (!item.introduction?.isGuessable || length < 2 || length > MAX_SYLLABLES)
    return null
  return questionsFor(item, {}).meaning
}

/** The questions for a new word, from easy to hard. Those that cannot be asked are left out. */
export function triesFor(item: ReviewItem, options: TryOptions = {}): Try[] {
  const { random = Math.random } = options
  const all = questionsFor(item, options)
  const tries = [
    // a guess has asked for the meaning already
    ...(guessFor(item) ? [] : oneOf(random, all.meaning, all.word)),
    ...(all.characters.length ? all.characters : oneOf(random, all.order)),
    ...oneOf(random, all.tones, all.hear),
  ]
  return all.gap && tries.length < MAX_TRIES ? [...tries, all.gap] : tries
}

/** One question for each word, of all kinds in turn as far as the words allow. */
export function questionForEach(
  items: ReviewItem[],
  options: TryOptions = {},
): { item: ReviewItem; question: Try }[] {
  const { random = Math.random } = options
  const uses = new Map<string, number>()
  return items.flatMap((item) => {
    const { characters, ...others } = questionsFor(item, options)
    const possible = shuffle(
      Object.entries({
        ...others,
        characters: [...drawAll(characters, random)][0] ?? null,
      }).filter((entry): entry is [string, Try] => entry[1] !== null),
      random,
    )
    const [first] = possible
    if (!first) return []
    const usesOf = (kind: string) => uses.get(kind) ?? 0
    const [kind, question] = possible.reduce(
      (best, other) => (usesOf(other[0]) < usesOf(best[0]) ? other : best),
      first,
    )
    uses.set(kind, usesOf(kind) + 1)
    return [{ item, question }]
  })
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
