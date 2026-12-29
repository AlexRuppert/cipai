import {
  overlapping,
  sentencesOf,
  type Range,
} from '@/lib/reader/sentences'
import {
  HELP_LIMITS,
  type ExplainedSentence,
  type HelpBlock,
  type WordHelp,
} from '@/lib/reader/text-help'
import { SENTENCE_LIMITS } from '@/lib/reader/sentence-explanation'
import { isRecord } from './checks'
import { isUsable, itemsOf, parseSentence } from './parseSentence'

/** "Fire + vehicle"; without the plus, it is only the meaning again. */
const LITERAL = /\S\s*\+\s*\S/

const pairsOf = (value: unknown): [string, string][] =>
  (Array.isArray(value) ? value : []).flatMap((pair): [string, string][] => {
    if (!Array.isArray(pair)) return []
    const [first, second]: unknown[] = pair
    return isUsable(first) && isUsable(second)
      ? [[first.trim(), second.trim()]]
      : []
  })

function parseWord(item: Record<string, unknown>, text: string): WordHelp[] {
  const { word: name, key, here, literal, frame, versus } = item
  const word = isUsable(name) ? name.trim() : ''
  if (!word || !text.includes(word)) return []
  const [other] = pairsOf([versus])
  const help: WordHelp = {
    word,
    ...(key === true && { isKey: true }),
    ...(isUsable(here) && { here: here.trim() }),
    ...(isUsable(literal) &&
      LITERAL.test(literal) && { literal: literal.trim() }),
    ...(isUsable(frame) && { frame: frame.trim() }),
    ...(other &&
      other[0] !== word && {
        versus: { word: other[0], difference: other[1] },
      }),
  }
  return Object.keys(help).length > 1 ? [help] : []
}

/**
 * Where AI means: the sentence as it copied it, or else from its first part to its last, as it may write
 * quotes differently.
 */
function findPlace(
  { zh, parts }: Record<string, unknown>,
  text: string,
  start: number,
): Range | undefined {
  if (isUsable(zh)) {
    const from = text.indexOf(zh.trim(), start)
    if (from >= 0) return [from, from + zh.trim().length]
  }
  let from = -1
  let end = start
  for (const [part] of pairsOf(parts)) {
    const at = text.indexOf(part, end)
    if (at < 0) return undefined
    if (from < 0) from = at
    end = at + part.length
  }
  return from < 0 ? undefined : [from, end]
}

function parseSentences(value: unknown, text: string): ExplainedSentence[] {
  const sentences = sentencesOf(text)
  const found: ExplainedSentence[] = []
  let end = 0
  for (const item of itemsOf(value)) {
    const place = findPlace(item, text, end)
    if (!place) continue
    // whole sentences, also if AI took several of a quote as one
    const [first, last] = overlapping(sentences, place)
    if (first < 0) continue
    const [from, to] = [sentences[first]![0], sentences[last]![1]]
    end = to
    const sentence = text.slice(from, to)
    if (sentence.length > SENTENCE_LIMITS.sentence) continue
    try {
      found.push({ sentence, explanation: parseSentence(item, sentence) })
    } catch {
      // the other sentences are still good
    }
  }
  return [
    ...new Map(found.map((entry) => [entry.sentence, entry])).values(),
  ].slice(0, HELP_LIMITS.explanations)
}

/** Keeps what is usable of the help for a text. It never throws: a text is good without help too. */
export function parseTextHelp(response: unknown, text: string): HelpBlock {
  if (!isRecord(response)) return { help: { words: [] }, explanations: [] }
  const names = pairsOf(response.names)
    .filter(([name]) => text.includes(name))
    .map(([name, who]) => ({ name, who }))
    .slice(0, HELP_LIMITS.names)
  const words = itemsOf(response.words).flatMap((item) =>
    parseWord(item, text),
  )
  // their meaning is with the word already
  const explained = new Set(words.flatMap(({ word, here }) => (here ? word : [])))
  return {
    help: {
      words: words.slice(0, HELP_LIMITS.words),
      ...(names.length > 0 && { names }),
    },
    explanations: parseSentences(response.sentences, text).map(
      ({ sentence, explanation: { words: phrases = [], ...explanation } }) => {
        const more = phrases.filter(({ word }) => !explained.has(word))
        return {
          sentence,
          explanation: { ...explanation, ...(more.length > 0 && { words: more }) },
        }
      },
    ),
  }
}

/** Of a block of a text. Only its own words are sent, none that the user knows. */
export const prepareRequest = (
  sentences: string[],
  words: { new: string[]; learning: string[] },
  keyWords: number,
) => {
  const text = sentences.join('\n')
  const inText = (all: string[]) =>
    all.filter((word) => text.includes(word)).join(' ')
  return {
    sentences,
    new: inText(words.new),
    learning: inText(words.learning),
    keyWords,
  }
}

/** Real answers took 7 to 11 tokens for each character of the text (December 2026). */
export const maxTokensForHelp = (length: number) => 1000 + length * 20
