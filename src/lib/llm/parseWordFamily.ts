import { mainDefinitions } from '@/lib/characters/overview'
import { FAMILY_LIMITS, type WordFamily } from '@/lib/characters/word-family'
import { normalizePinyin } from '@/lib/dictionary/pinyin'
import { hasReading } from '@/lib/suggestions/shared-characters'
import { isRecord, isText, unexpectedFormat } from './checks'

interface Character {
  char: string
  pinyin: string
}

/** The answer is shared, so it uses nothing about the user. */
export const wordFamilyRequest = ({
  char,
  pinyin,
  definitions,
}: Character & { definitions: string[] }) => ({
  char,
  pinyin,
  meanings: mainDefinitions(definitions),
})

/** Without words that do not belong to the character in this reading. One word is no family. */
export function parseWordFamily(
  response: unknown,
  { char, pinyin }: Character,
): WordFamily {
  if (!isRecord(response) || !isText(response.meaning)) throw unexpectedFormat()
  const meaning = response.meaning.trim()
  const items = Array.isArray(response.words)
    ? response.words.filter(isRecord)
    : []
  const words = new Map<string, WordFamily['words'][number]>()
  for (const { charText, pinyinToneNumbersText, literal } of items) {
    if (!isText(charText) || !isText(pinyinToneNumbersText)) continue
    if (!isText(literal)) continue
    const word = {
      charText: charText.trim(),
      pinyinText: normalizePinyin(pinyinToneNumbersText),
      literal: literal.trim(),
    }
    const fits =
      word.charText !== char &&
      word.charText.length <= FAMILY_LIMITS.word &&
      word.pinyinText.length <= FAMILY_LIMITS.pinyin &&
      word.literal.length <= FAMILY_LIMITS.text &&
      hasReading(word, char, pinyin)
    if (fits && !words.has(word.charText)) words.set(word.charText, word)
  }
  if (
    meaning.length > FAMILY_LIMITS.text ||
    words.size < FAMILY_LIMITS.minWords
  )
    throw unexpectedFormat()
  return {
    meaning,
    words: [...words.values()].slice(0, FAMILY_LIMITS.maxWords),
  }
}
