import catalogue from '@/assets/data/grammar/catalogue.json'
import {
  hasHanzi,
  isWorthSaying,
  pointsPossibleIn,
  type CatalogueEntry,
} from '@/lib/grammar/grammar'
import {
  SENTENCE_LIMITS,
  type SentenceExplanation,
  type SentencePart,
} from '@/lib/reader/sentence-explanation'
import { isRecord, isText, unexpectedFormat } from './checks'

/** Their patterns name only some of the words that can be there. */
const WITH_OTHER_WORDS = new Set(['result', 'separable'])

/** With the title only where the pattern alone says little: tokens cost the user money. */
export const nameOf = ({ id, title, pattern }: CatalogueEntry) =>
  hasHanzi(pattern) && !WITH_OTHER_WORDS.has(id)
    ? pattern
    : `${pattern} (${title})`

export const sentenceInput = (sentence: string) => ({
  points: Object.fromEntries(
    pointsPossibleIn(sentence, catalogue)
      .filter(isWorthSaying)
      .map((entry) => [entry.id, nameOf(entry)]),
  ),
  sentence,
})

/** Room for a long translation, and for the sentence once more in parts with their meaning. */
export const maxTokensOf = (sentence: string) => 400 + sentence.length * 5

export const isUsable = (value: unknown): value is string =>
  isText(value) && value.length <= SENTENCE_LIMITS.text

export const itemsOf = (value: unknown) =>
  Array.isArray(value) ? value.filter(isRecord) : []

/** AI often writes the pattern of a point instead of its id. */
const POINTS_BY_PATTERN: ReadonlyMap<unknown, CatalogueEntry> = new Map(
  catalogue
    .flatMap(({ points }) => points)
    .map((entry) => [entry.pattern, entry]),
)

const POINTS: ReadonlyMap<unknown, CatalogueEntry> = new Map(
  catalogue.flatMap(({ points }) => points).map((entry) => [entry.id, entry]),
)

/** With a tone after each syllable. */
const PINYIN = /^(?:[a-z]+[1-5])+$/

const countHanzi = (text: string) => text.match(/\p{Script=Han}/gu)?.length ?? 0

/** Undefined if they do not follow the sentence, or are only the whole sentence again. */
function parseParts(
  value: unknown,
  sentence: string,
): SentencePart[] | undefined {
  const parts: SentencePart[] = []
  let end = 0
  for (const pair of Array.isArray(value) ? value : []) {
    if (!Array.isArray(pair)) continue
    const [text, meaning]: unknown[] = pair
    if (!isUsable(text) || !isUsable(meaning)) continue
    const start = sentence.indexOf(text.trim(), end)
    if (start < 0) continue
    end = start + text.trim().length
    parts.push({ text: text.trim(), meaning: meaning.trim() })
  }
  const covered = countHanzi(parts.map(({ text }) => text).join(''))
  return parts.length > 1 &&
    parts.length <= SENTENCE_LIMITS.parts &&
    covered > countHanzi(sentence) / 2
    ? parts
    : undefined
}

/** Drops what is unusable. Without a translation, the answer is useless. */
export function parseSentence(
  response: unknown,
  sentence: string,
): SentenceExplanation {
  if (!isRecord(response) || !isUsable(response.translation))
    throw unexpectedFormat()
  const parts = parseParts(response.parts, sentence)
  const grammar = itemsOf(response.grammar)
    .flatMap(({ pattern, explanation, point, at }) => {
      const entry = POINTS.get(point) ?? POINTS_BY_PATTERN.get(pattern)
      // the app knows the pattern of a point, so AI need not repeat it
      const name = entry?.pattern ?? pattern
      if (!isUsable(name) || !isUsable(explanation)) return []
      if (entry && !isWorthSaying(entry)) return []
      const places = (Array.isArray(at) ? at : [])
        .filter(isUsable)
        .map((word) => word.trim())
        .filter((word) => sentence.includes(word))
        .slice(0, SENTENCE_LIMITS.places)
      return [
        {
          pattern: name.trim(),
          explanation: explanation.trim(),
          ...(entry && { point: entry.id }),
          ...(places.length > 0 && { at: places }),
        },
      ]
    })
    .slice(0, SENTENCE_LIMITS.grammar)
  const words = (Array.isArray(response.words) ? response.words : [])
    .flatMap((item: unknown) => {
      // a pair is shorter where there are many
      const [word, meaning]: unknown[] = Array.isArray(item)
        ? item
        : isRecord(item)
          ? [item.word, item.meaning]
          : []
      return (
      isUsable(word) && isUsable(meaning) && sentence.includes(word.trim())
        ? [{ word: word.trim(), meaning: meaning.trim() }]
        : [])
    })
    .slice(0, SENTENCE_LIMITS.words)
  const readings = (Array.isArray(response.readings) ? response.readings : [])
    .flatMap((item: unknown) => {
      const [word, pinyin]: unknown[] = Array.isArray(item) ? item : []
      if (!isUsable(word) || !sentence.includes(word.trim())) return []
      const reading = isUsable(pinyin)
        ? pinyin.replaceAll(/\s/g, "").toLowerCase().replaceAll(/u:|ü/g, "v")
        : ""
      return PINYIN.test(reading) ? [{ word: word.trim(), pinyin: reading }] : []
    })
    .slice(0, SENTENCE_LIMITS.readings)
  const { note, simple } = response
  return {
    translation: response.translation.trim(),
    ...(parts && { parts }),
    ...(grammar.length > 0 && { grammar }),
    ...(words.length > 0 && { words }),
    ...(isUsable(note) && { note: note.trim() }),
    ...(isUsable(simple) &&
      hasHanzi(simple) &&
      simple.trim() !== sentence && { simple: simple.trim() }),
    ...(readings.length > 0 && { readings }),
  }
}
