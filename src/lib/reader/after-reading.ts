// A short round about a text that AI has prepared, made without asking AI again.
import { areAlike, shareMeaning } from '../dictionary/synonyms'
import { hasHanzi, joinWords, type WordGroup } from '../grammar/grammar'
import { shuffle } from '../training/certainty'
import { statusOf, type ReaderWord } from './reading'
import type { SentencePart } from './sentence-explanation'
import { groupPieces, type SentencePiece } from './sentence-parts'

export interface TextWord extends ReaderWord {
  definitions?: string[]
  partsOfSpeech?: string[] | null
}

/** A sentence of the text, with what AI said about it. */
export interface PreparedSentence<T extends TextWord = TextWord> {
  text: string
  translation: string
  parts: SentencePart[]
  pieces: SentencePiece<T>[]
}

export type TextQuestion<T extends TextWord = TextWord> = {
  sentence: PreparedSentence<T>
} & (
  | {
      /** To hear and to build from its parts. */
      kind: 'order'
      groups: (WordGroup & { isMoved: true })[]
      tiles: WordGroup[]
    }
  | {
      kind: 'gap'
      groups: WordGroup[]
      /** Which group is missing. */
      gap: number
      right: string
      options: SentencePiece<T>[]
    }
)

const MAX_QUESTIONS = 8
/** Fewer are not worth a round. */
export const MIN_QUESTIONS = 3
/** Fewer parts say nothing about the order, and more do not fit on a phone. */
const MIN_PARTS = 3
const MAX_PARTS = 8
const WRONG_OPTIONS = 3
/** Of the most frequent words, whose place says enough, such as 的 and 是. */
const TOO_COMMON = 60

const HAS_WORDS = /[\p{L}\p{N}]/u

/** Punctuation stays with the word before it. */
function toGroups<T>(pieces: SentencePiece<T>[]) {
  const groups: { words: SentencePiece<T>[]; after: string }[] = []
  for (const piece of pieces) {
    const last = groups.at(-1)
    if (last && !HAS_WORDS.test(piece.text)) last.after += piece.text.trim()
    else groups.push({ words: [piece], after: '' })
  }
  return groups
}

export const isInOrder = (
  { groups }: Extract<TextQuestion, { kind: 'order' }>,
  placed: WordGroup[],
) =>
  placed.length === groups.length &&
  placed.every(
    ({ words }, index) => joinWords(words) === joinWords(groups[index]!.words),
  )

function askOrder<T extends TextWord>(
  sentence: PreparedSentence<T>,
  random: () => number,
): TextQuestion<T> | null {
  const { pieces, parts } = sentence
  const groups = groupPieces(pieces, parts).map(({ pieces, after }) => ({
    words: pieces,
    after,
    isMoved: true as const,
  }))
  if (groups.length < MIN_PARTS || groups.length > MAX_PARTS) return null
  // punctuation would tell which part is the last one
  const tiles = shuffle(
    groups.map(({ words }) => ({ words, after: '' })),
    random,
  )
  const question = { kind: 'order' as const, sentence, groups, tiles }
  // nothing to do if they are in order by chance
  return isInOrder(question, tiles)
    ? { ...question, tiles: tiles.toReversed() }
    : question
}

/** Words of the text that would be wrong here, those of the same kind first. */
function wrongFor<T extends TextWord>(
  { text, entry }: SentencePiece<T> & { entry: T },
  sentence: PreparedSentence<T>,
  all: SentencePiece<T>[],
  random: () => number,
): SentencePiece<T>[] {
  const kinds = new Set(entry.partsOfSpeech)
  const distance = (other: SentencePiece<T>) =>
    (other.entry!.partsOfSpeech?.some((kind) => kinds.has(kind)) ? 0 : 1) +
    Math.min(2, Math.abs(other.text.length - text.length))
  const seen = new Set<string>()
  return shuffle(all, random)
    .filter((other) => {
      if (!other.entry || !hasHanzi(other.text) || seen.has(other.text))
        return false
      seen.add(other.text)
      return (
        other.entry.rank > TOO_COMMON &&
        !sentence.text.includes(other.text) &&
        !areAlike(text, other.text) &&
        !shareMeaning(entry.definitions ?? [], other.entry.definitions ?? [])
      )
    })
    .toSorted((a, b) => distance(a) - distance(b))
    .slice(0, WRONG_OPTIONS)
}

function askGap<T extends TextWord>(
  sentence: PreparedSentence<T>,
  all: SentencePiece<T>[],
  random: () => number,
): TextQuestion<T> | null {
  const groups = toGroups(sentence.pieces)
  // a gap in one or two words could be anything
  if (groups.length < MIN_PARTS) return null
  const candidates = groups.flatMap(({ words: [word] }, gap) =>
    word?.entry &&
    hasHanzi(word.text) &&
    word.entry.rank > TOO_COMMON &&
    sentence.text.split(word.text).length === 2
      ? [{ word: { ...word, entry: word.entry }, gap }]
      : [],
  )
  // what the user is still learning is worth more than what they know
  const byStatus = shuffle(candidates, random).toSorted(
    (a, b) =>
      Number(statusOf(a.word.entry) === 'known') -
      Number(statusOf(b.word.entry) === 'known'),
  )
  for (const { word, gap } of byStatus) {
    const wrong = wrongFor(word, sentence, all, random)
    if (wrong.length === WRONG_OPTIONS)
      return {
        kind: 'gap',
        sentence,
        groups,
        gap,
        right: word.text,
        options: shuffle([word, ...wrong], random),
      }
  }
  return null
}

/** Each sentence at most once, in the order of the text; both kinds in turns, as far as possible. */
export function planTextRound<T extends TextWord>(
  sentences: PreparedSentence<T>[],
  { canHear }: { canHear: boolean },
  random: () => number = Math.random,
): TextQuestion<T>[] {
  // a sentence that comes twice in the text is asked once
  const distinct = [...new Map(sentences.map((s) => [s.text, s])).values()]
  const all = distinct.flatMap(({ pieces }) => pieces)
  const questions: TextQuestion<T>[] = []
  for (const sentence of shuffle(distinct, random)) {
    if (questions.length === MAX_QUESTIONS) break
    const order = () => (canHear ? askOrder(sentence, random) : null)
    const gap = () => askGap(sentence, all, random)
    const question =
      questions.length % 2 ? (gap() ?? order()) : (order() ?? gap())
    if (question) questions.push(question)
  }
  return questions.toSorted(
    (a, b) => distinct.indexOf(a.sentence) - distinct.indexOf(b.sentence),
  )
}
