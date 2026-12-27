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
const nameOf = ({ id, title, pattern }: CatalogueEntry) =>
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

const isUsable = (value: unknown): value is string =>
  isText(value) && value.length <= SENTENCE_LIMITS.text

const itemsOf = (value: unknown) =>
  Array.isArray(value) ? value.filter(isRecord) : []

const POINTS: ReadonlyMap<unknown, CatalogueEntry> = new Map(
  catalogue.flatMap(({ points }) => points).map((entry) => [entry.id, entry]),
)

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
    .flatMap(({ pattern, explanation, point }) => {
      const entry = POINTS.get(point)
      // the app knows the pattern of a point, so AI need not repeat it
      const name = entry?.pattern ?? pattern
      if (!isUsable(name) || !isUsable(explanation)) return []
      if (entry && !isWorthSaying(entry)) return []
      return [
        {
          pattern: name.trim(),
          explanation: explanation.trim(),
          ...(entry && { point: entry.id }),
        },
      ]
    })
    .slice(0, SENTENCE_LIMITS.grammar)
  const words = itemsOf(response.words)
    .flatMap(({ word, meaning }) =>
      isUsable(word) && isUsable(meaning) && sentence.includes(word.trim())
        ? [{ word: word.trim(), meaning: meaning.trim() }]
        : [],
    )
    .slice(0, SENTENCE_LIMITS.words)
  return {
    translation: response.translation.trim(),
    ...(parts && { parts }),
    ...(grammar.length > 0 && { grammar }),
    ...(words.length > 0 && { words }),
  }
}
