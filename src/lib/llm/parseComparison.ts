import type { EntryContent } from '@/lib/dictionary/entry-content'
import { normalizePinyin } from '@/lib/dictionary/pinyin'
import { isRecord, isText, parseExample, unexpectedFormat } from './checks'


export interface ComparedWord {
  charText: string
  pinyinText: string
}

export interface Comparison {
  difference: string
  words: (ComparedWord & {
    use: string
    example?: NonNullable<EntryContent['example']>
  })[]
}

/** In the order of the given words. A comparison without one of them is useless. */
export function parseComparison(
  response: unknown,
  words: ComparedWord[],
): Comparison {
  if (!isRecord(response) || !isText(response.difference))
    throw unexpectedFormat()
  const unused = Array.isArray(response.words)
    ? response.words.filter(isRecord)
    : []
  return {
    difference: response.difference.trim(),
    words: words.map(({ charText, pinyinText }) => {
      // the same Hanzi can be compared in two readings, which come in the order asked
      const index = unused.findIndex(
        (item) => isText(item.charText) && item.charText.trim() === charText,
      )
      const [found] = index < 0 ? [] : unused.splice(index, 1)
      if (!found || !isText(found.use)) throw unexpectedFormat()
      const example = parseExample(found.example)
      return {
        charText,
        pinyinText,
        use: found.use.trim(),
        ...(example && {
          example: {
            charText: example.sentence.trim(),
            pinyinText: normalizePinyin(example.pinyinToneNumbersText),
            translation: example.translation.trim(),
          },
        }),
      }
    }),
  }
}
