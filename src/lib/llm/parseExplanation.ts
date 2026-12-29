import {
  cleanExplanation,
  EXPLANATION_LIMITS,
  type Explanation,
} from '@/lib/dictionary/explanation'
import { containsHanzi } from '@/lib/dictionary/dictionary'
import type { EntryContent } from '@/lib/dictionary/entry-content'
import { normalizePinyin } from '@/lib/dictionary/pinyin'
import { isRecord, isText, parseExample, unexpectedFormat } from './checks'

/** With more meanings, AI picks those to learn first. */
const FEW_MEANINGS = 3

export interface WordToExplain {
  charText: string
  pinyinText: string
  definitions?: string[]
  example?: NonNullable<EntryContent['example']>
  measureWord?: string | null
}

export interface ExplainAnswer {
  explanation: Explanation
  /** Only what the entry lacked. */
  example?: NonNullable<EntryContent['example']>
  measureWord?: string
}

/** Only what the AI needs: tokens cost the user money. */
export function explainRequest(word: WordToExplain) {
  const meanings = word.definitions ?? []
  const hasMany = meanings.length > FEW_MEANINGS
  return {
    word: word.charText,
    pinyin: word.pinyinText,
    meanings: hasMany
      ? meanings.map((text, index) => `${index + 1}: ${text}`)
      : meanings,
    missing: [
      ...(word.example?.charText ? [] : ['example']),
      ...(word.measureWord ? [] : ['measureWord']),
      ...(hasMany ? ['main'] : []),
    ],
  }
}

export function parseExplanation(
  response: unknown,
  word: WordToExplain,
): ExplainAnswer {
  if (!isRecord(response) || !isText(response.usage)) throw unexpectedFormat()
  const { usage, similar, measureWord, main } = response
  const { missing } = explainRequest(word)

  const words = Array.isArray(similar) ? similar.filter(isRecord) : []
  const numbers =
    missing.includes('main') && Array.isArray(main) ? main : []
  const explanation = cleanExplanation({
    usage,
    mainMeanings: numbers.flatMap(
      (n) => word.definitions?.[Number(n) - 1] ?? [],
    ),
    similar: words.flatMap(
      ({ charText, pinyinToneNumbersText, difference }) =>
        isText(charText) &&
        containsHanzi(charText) &&
        charText.trim() !== word.charText &&
        isText(pinyinToneNumbersText) &&
        isText(difference)
          ? [
              {
                charText: charText.trim(),
                pinyinText: normalizePinyin(pinyinToneNumbersText),
                difference: difference.trim(),
              },
            ]
          : [],
    ),
  })

  const example = missing.includes('example')
    ? parseExample(response.example)
    : undefined
  const isMeasureWord =
    missing.includes('measureWord') &&
    isText(measureWord) &&
    containsHanzi(measureWord) &&
    measureWord.length <= EXPLANATION_LIMITS.word
  return {
    explanation,
    ...(example && {
      example: {
        charText: example.sentence.trim(),
        pinyinText: normalizePinyin(example.pinyinToneNumbersText),
        translation: example.translation.trim(),
      },
    }),
    ...(isMeasureWord && { measureWord: measureWord.trim() }),
  }
}
