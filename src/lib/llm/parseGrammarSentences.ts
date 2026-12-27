import { normalizePinyin } from '@/lib/dictionary/pinyin'
import {
  groupWords,
  hasHanzi,
  joinWords,
  partsOf,
  practicedIn,
  readWords,
  type CatalogueEntry,
  type GrammarPoint,
  type MarkedWord,
} from '@/lib/grammar/grammar'
import {
  OWN_SENTENCE_LIMITS,
  type OwnSentence,
} from '@/lib/grammar/own-sentences'
import type { ReaderDto } from '@/server/api/reader/reader.schema'
import { isRecord, isText, unexpectedFormat } from './checks'
import { levelOf } from './parseMemoryAid'

/** A point for which AI writes sentences. */
export interface AskedPoint {
  entry: Pick<CatalogueEntry, 'id' | 'title' | 'pattern'>
  text: Pick<GrammarPoint, 'examples' | 'practice' | 'marked'>
  count: number
}

const partsIn = (marked: string) =>
  new Set(readWords(marked).flatMap(({ part }) => part ?? []))

const examplesOf = ({ text }: AskedPoint) =>
  text.examples.flatMap(({ zh }) => text.marked[zh] ?? [])

/** The words and slots that may be marked in sentences of the point. */
const allowedParts = ({ entry, text }: AskedPoint) =>
  new Set([
    ...partsOf(entry.pattern),
    ...Object.values(text.marked).flatMap((marked) => [...partsIn(marked)]),
  ])

/** Their pattern shows a form with example words, such as 高高的, that every sentence fills differently. */
const FORMS = new Set(['adjective-double', 'parts-and-times'])

/** Fixed words are those of the pattern, alone or together, such as 的 and 时候 for 的时候. */
function isMarkedRight(words: MarkedWord[], point: AskedPoint): boolean {
  const allowed = allowedParts(point)
  const inTexts = Object.values(point.text.marked).flatMap(readWords)
  return groupWords(words).every(({ words: group, kind }) => {
    const part = group[0]?.part
    if (!kind || !part) return true
    if (kind === 'slot') return allowed.has(part)
    if (joinWords(group) === part)
      return allowed.has(part) || FORMS.has(point.entry.id)
    // as in the texts of the app: 没有 for 有
    return group.every(({ text }) =>
      inTexts.some((word) => word.text === text && word.part === part),
    )
  })
}

/** Words that all examples have. Without them, a sentence hardly shows the pattern. */
function neededParts(point: AskedPoint): string[] {
  if (FORMS.has(point.entry.id)) return []
  const [first, ...others] = examplesOf(point).map(partsIn)
  return [...(first ?? [])].filter(
    (part) => hasHanzi(part) && others.every((o) => o.has(part)),
  )
}

/** Only what the AI needs: tokens cost the user money. */
export function grammarSentencesRequest(
  points: AskedPoint[],
  {
    known,
    knownWords,
    knownCharacters,
    learning,
  }: Pick<
    ReaderDto.Material,
    'known' | 'knownWords' | 'knownCharacters' | 'learning'
  >,
  saved: readonly OwnSentence[] = [],
) {
  return {
    points: Object.fromEntries(
      points.map((point) => [
        point.entry.id,
        {
          pattern: point.entry.pattern,
          title: point.entry.title,
          parts: FORMS.has(point.entry.id)
            ? `the whole form as the sentence has it, like ${partsOf(point.entry.pattern).join(' or ')}`
            : [...allowedParts(point)].join(', '),
          example: examplesOf(point)[0] ?? '',
          not: [
            ...practicedIn(point.text).map(({ zh }) => zh),
            ...saved
              .filter((sentence) => sentence.point === point.entry.id)
              .map(({ marked }) => joinWords(readWords(marked))),
          ].join(' '),
          count: point.count,
        },
      ]),
    ),
    level: levelOf(knownCharacters),
    known: known.join(' '),
    ...(knownWords <= known.length && { knownIsAll: true }),
    ...(learning.length && { learning }),
  }
}

/** A sentence of 15 characters with pinyin, parts and wrong words is about 250 tokens. */
export const maxTokensForSentences = (count: number) => 200 + count * 400

const MAX_LENGTH = 20
const listOf = (value: unknown): unknown[] =>
  Array.isArray(value) ? value : []

/** Undefined unless there is a syllable for each character; 儿 may be part of the one before. */
function readPinyin(text: string, value: unknown): string | undefined {
  if (!isText(value)) return undefined
  const written = value.replaceAll(/[\s'’]/g, '')
  // the normal form would add tones that are missing
  if (!/^(\p{L}+[0-5])+$/u.test(written)) return undefined
  const pinyin = normalizePinyin(written)
  if (!/^([a-z]+[1-5])+$/.test(pinyin)) return undefined
  const missing = [...text].length - pinyin.replaceAll(/\D/g, '').length
  return missing === 0 || (missing === 1 && text.endsWith('儿'))
    ? pinyin
    : undefined
}

function readWord(value: unknown): MarkedWord | undefined {
  const [text, pinyin, part] = listOf(value)
  if (!isText(text)) return undefined
  if (/^\p{P}+$/u.test(text)) return { text, pinyin: '' }
  const read = /^\p{Script=Han}+$/u.test(text) && readPinyin(text, pinyin)
  if (!read) return undefined
  return { text, pinyin: read, ...(isText(part) && { part: part.trim() }) }
}

const writeWord = ({ text, pinyin, part }: MarkedWord) =>
  [text, pinyin, part].filter(Boolean).join('|')

/** Words that some speakers use for each other, or that often both fit. AI offers them as wrong anyway. */
const ALIKE = [
  '把 给 将',
  '了 过',
  '和 跟 同 与',
  '被 让 叫 给',
  '但是 可是 不过',
  '虽然 尽管',
  '完 好',
  '就 才',
  '还 再 又',
  '对 给',
  '往 向 朝',
  '吧 吗',
].map((group) => group.split(' '))
const areAlike = (one: string, other: string) =>
  ALIKE.some((group) => group.includes(one) && group.includes(other))

const WRONG_WORDS = 3

/** Undefined if the question would be unfair. The sentence can then still be put in order. */
function readGap(value: unknown, words: MarkedWord[]): OwnSentence['gap'] {
  if (!isRecord(value)) return undefined
  const groups = groupWords(words)
  const same = groups.filter((group) => joinWords(group.words) === value.word)
  if (same.length !== 1 || same[0]?.kind !== 'fixed') return undefined
  const word = joinWords(same[0].words)
  const used = new Set([word])
  const wrong = listOf(value.wrong)
    .flatMap((item) => readWord(listOf(item).slice(0, 2)) ?? [])
    .filter(
      ({ text, pinyin }) =>
        pinyin && !areAlike(word, text) && !used.has(text) && used.add(text),
    )
    .slice(0, WRONG_WORDS)
  return wrong.length === WRONG_WORDS
    ? { word, wrong: wrong.map(writeWord) }
    : undefined
}

function readSentence(value: unknown, point: AskedPoint) {
  if (!isRecord(value) || !isText(value.en)) return undefined
  const words = listOf(value.words).map(readWord)
  if (!words.every((word) => word !== undefined)) return undefined
  const zh = joinWords(words)
  const parts = new Set(words.flatMap(({ part }) => part ?? []))
  const isUsable =
    hasHanzi(zh) &&
    [...zh].length <= MAX_LENGTH &&
    value.en.length <= OWN_SENTENCE_LIMITS.en &&
    parts.size > 0 &&
    isMarkedRight(words, point) &&
    neededParts(point).every((part) => parts.has(part))
  if (!isUsable) return undefined
  // a form such as 长长的 has no wrong words that are surely wrong
  const gap = FORMS.has(point.entry.id)
    ? undefined
    : readGap(value.gap, words)
  return {
    point: point.entry.id,
    marked: words.map(writeWord).join(' '),
    en: value.en.trim(),
    ...(gap && { gap }),
  }
}

/** Drops what is unusable, too many, or there already. */
export function parseGrammarSentences(
  response: unknown,
  points: AskedPoint[],
  saved: readonly OwnSentence[] = [],
): OwnSentence[] {
  const present = new Set(
    [
      ...points.flatMap(({ text }) => Object.values(text.marked)),
      ...saved.map(({ marked }) => marked),
    ].map((marked) => joinWords(readWords(marked))),
  )
  const left = new Map(points.map(({ entry, count }) => [entry.id, count]))
  const sentences = listOf(isRecord(response) && response.sentences).flatMap(
    (item): OwnSentence[] => {
      const point = points.find(
        ({ entry }) => isRecord(item) && item.point === entry.id,
      )
      const sentence = point && readSentence(item, point)
      if (!sentence) return []
      const zh = joinWords(readWords(sentence.marked))
      const room = left.get(sentence.point) ?? 0
      if (present.has(zh) || !room) return []
      present.add(zh)
      left.set(sentence.point, room - 1)
      return [sentence]
    },
  )
  if (!sentences.length) throw unexpectedFormat()
  return sentences
}
