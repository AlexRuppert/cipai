import type { SuggestedWord } from '@/lib/word-lists/suggested-words'
import type { ReaderDto } from '@/server/api/reader/reader.schema'
import { readAiWord } from './ai-words'
import { isRecord, isText, unexpectedFormat } from './checks'
import { levelOf } from './parseMemoryAid'

/** Longer ones are sentences. */
const MAX_HANZI = 8
const MAX_MEANING_LENGTH = 100
const MAX_TITLE_LENGTH = 100
/** More than were asked for would be a list without end. */
const MAX_WORDS_OF_ANSWER = 30

/** Only what the AI needs: tokens cost the user money. */
export const suggestedWordsRequest = (
  situation: string,
  {
    known,
    knownCharacters,
  }: Pick<ReaderDto.Material, 'known' | 'knownCharacters'>,
  /** Those that the user has seen already. */
  not: SuggestedWord[] = [],
) => ({
  situation: situation.trim(),
  level: levelOf(knownCharacters),
  // shorter than a list in JSON
  known: known.join(' '),
  ...(not.length && { not: not.map(({ charText }) => charText).join(' ') }),
})

function readWord(value: unknown): SuggestedWord | undefined {
  const word = readAiWord(value)
  if (!word?.pinyin || !word.part) return undefined
  if (word.text.length > MAX_HANZI || word.part.length > MAX_MEANING_LENGTH)
    return undefined
  return {
    charText: word.text,
    pinyinText: word.pinyin,
    meaning: word.part,
  }
}

/** The words that are new, without any if AI knows none. */
export function parseSuggestedWords(
  response: unknown,
  not: SuggestedWord[] = [],
): { title: string; words: SuggestedWord[] } {
  if (!isRecord(response) || !Array.isArray(response.words))
    throw unexpectedFormat()
  const usable = response.words.flatMap((word) => readWord(word) ?? [])
  if (response.words.length && !usable.length) throw unexpectedFormat()
  const seen = new Set(not.map(({ charText }) => charText))
  const words = usable.filter(({ charText }) => {
    if (seen.has(charText)) return false
    seen.add(charText)
    return true
  })
  const title = isText(response.title) ? response.title.trim() : ''
  return {
    title: title.slice(0, MAX_TITLE_LENGTH),
    words: words.slice(0, MAX_WORDS_OF_ANSWER),
  }
}
