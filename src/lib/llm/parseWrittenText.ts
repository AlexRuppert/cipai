import type { CatalogueEntry } from '@/lib/grammar/grammar'
import { MAX_TEXT_LENGTH } from '@/lib/reader/reading'
import { MAX_TITLE_LENGTH } from '@/lib/reader/saved-text'
import {
  KINDS,
  wordCounts,
  type TextWishes,
} from '@/lib/reader/text-wishes'
import type { ReaderDto } from '@/server/api/reader/reader.schema'
import { isRecord, isText, unexpectedFormat } from './checks'
import { maxTokensForHelp, parseTextHelp } from "./parseTextHelp"
import type { ExplainedSentence, TextHelp } from "@/lib/reader/text-help"
import { levelOf } from './parseMemoryAid'

const describe = ({ pattern, title }: CatalogueEntry) => `${pattern} (${title})`

/** Only what the AI needs: tokens cost the user money. */
export function writtenTextRequest(
  wishes: Pick<TextWishes, 'length' | 'learning' | 'newWords' | 'kind'>,
  {
    known,
    knownWords,
    knownCharacters,
    learning,
    hints,
  }: Pick<
    ReaderDto.Material,
    'known' | 'knownWords' | 'knownCharacters' | 'learning' | 'hints'
  >,
  {
    topic,
    points,
    options = [],
  }: {
    topic: string
    points: CatalogueEntry[]
    /** AI uses those of them that fit. */
    options?: CatalogueEntry[]
  },
) {
  const { length, kind } = wishes
  const { newWords } = wordCounts(wishes)
  return {
    kind: `${kind}: ${KINDS[kind].guide}`,
    ...(topic.trim() && { topic: topic.trim() }),
    length,
    level: levelOf(knownCharacters),
    // shorter than a list in JSON
    known: known.join(' '),
    // otherwise AI takes them for examples of what a beginner knows
    ...(knownWords <= known.length && { knownIsAll: true }),
    ...(points.length && { grammar: points.map(describe) }),
    ...(options.length && { grammarOptions: options.map(describe) }),
    ...(learning.length && { learning }),
    ...(newWords && { newWords, hints: hints.join(' ') }),
  }
}

/** Enough for a text twice as long as wanted, with its help. */
export const maxTokensFor = (length: number) => maxTokensForHelp(length * 2)

/** At least this share must be Hanzi, or it is not a Chinese text. */
const MIN_HANZI = 0.5

export interface WrittenText {
  title: string
  content: string
  /** For reading it; what AI left out can be asked for later. */
  help: TextHelp
  explanations: ExplainedSentence[]
}

export function parseWrittenText(response: unknown): WrittenText {
  if (!isRecord(response) || !isText(response.text)) throw unexpectedFormat()
  const content = response.text.replaceAll(/\r\n?/g, '\n').trim()
  const hanzi = content.match(/\p{Script=Han}/gu)?.length ?? 0
  const length = content.replaceAll(/\s/g, '').length
  if (hanzi < length * MIN_HANZI || content.length > MAX_TEXT_LENGTH)
    throw unexpectedFormat()
  // the list shows the start of a text without a title
  const title = isText(response.title) ? response.title.trim() : ''
  return {
    title: title.length <= MAX_TITLE_LENGTH ? title : '',
    content,
    ...parseTextHelp(response, content),
  }
}
