import { getKey } from '@/lib/dictionary/dictionary'
import type { ListedWord } from '@/lib/transfer/word-list'
import type { ReaderDto } from '@/server/api/reader/reader.schema'

export const MAX_SITUATION_LENGTH = 200
/** For one situation, however often the user asks for more. */
export const MAX_SUGGESTED_WORDS = 100

/** A word that AI suggests for a situation. */
export interface SuggestedWord {
  charText: string
  pinyinText: string
  meaning: string
}

/** Its pinyin and meaning tell which entry is meant. */
export const toListed = ({
  charText,
  pinyinText,
  meaning,
}: SuggestedWord): ListedWord => ({
  text: charText,
  hints: [pinyinText, meaning],
})

export const definitionsOf = ({ meaning }: Pick<SuggestedWord, 'meaning'>) =>
  meaning
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean)

/** An entry from what AI said, for a word that the dictionary lacks. */
const toEntry = (
  { charText, pinyinText, meaning }: SuggestedWord,
  id: number,
): ReaderDto.Word => ({
  id,
  key: getKey(charText, pinyinText),
  charText,
  pinyinText,
  type: 'word',
  source: 'LLM',
  hsk: 999999,
  rank: 999999,
  definitions: definitionsOf({ meaning }),
  measureWord: null,
  segments: [],
  hasFlashcards: false,
  level: null,
  isKnown: false,
})

/** Whether the entry is only what AI said, and not in the dictionary yet. */
export const isUnsaved = ({ id }: { id: number }) => id < 0

/** Finds the entries of the dictionary, or else the one that AI described. */
export function withEntriesByAi(
  words: SuggestedWord[],
  readingsOf: (text: string) => ReaderDto.Word[],
): (text: string) => ReaderDto.Word[] {
  const byAi = new Map(
    words.map((word, index) => [word.charText, toEntry(word, -1 - index)]),
  )
  return (text) => {
    const readings = readingsOf(text)
    const entry = byAi.get(text)
    return readings.length || !entry ? readings : [entry]
  }
}
