import type { Result } from '@/../llm/system-prompts/lookup-dictionary'
import { isRecord, isText, parseExample, unexpectedFormat } from './checks'

type Entry = Result['entries'][number]

const POS = {
  noun: true,
  verb: true,
  adjective: true,
  adverb: true,
  pronoun: true,
  preposition: true,
  conjunction: true,
  particle: true,
  'measure word': true,
  interjection: true,
  numeral: true,
  idiom: true,
  phrase: true,
} satisfies Record<Entry['pos'], true>

/** Returns undefined when a field that identifies or explains the entry is unusable. */
function parseEntry(value: unknown): Entry | undefined {
  if (!isRecord(value)) return undefined
  const { charText, pinyinToneNumbersText, pos, measureWord } = value
  if (!isText(charText) || !isText(pinyinToneNumbersText)) return undefined

  const definitions = Array.isArray(value.definitions)
    ? value.definitions.filter(isText)
    : []
  if (definitions.length === 0) return undefined

  const segments = Array.isArray(value.segments)
    ? value.segments.map(parseEntry)
    : []

  return {
    charText,
    pinyinToneNumbersText,
    definitions,
    // the mapping falls back to "unknown" for a missing part of speech
    pos: (typeof pos === 'string' && Object.hasOwn(POS, pos)
      ? pos
      : undefined) as Entry['pos'],
    example: parseExample(value.example),
    measureWord: isText(measureWord) ? measureWord : undefined,
    // a phrase with a missing part would be wrong, so keep all segments or none
    segments: segments.every((segment) => segment !== undefined)
      ? segments
      : [],
  }
}

/**
 * Model output is untrusted. Optional fields that are malformed are dropped, as
 * are entries without usable Hanzi, pinyin or definitions. Throws when nothing in
 * the response has the expected structure or every entry was unusable.
 */
export function parseLookupResponse(response: unknown): Result[] {
  const items = Array.isArray(response) ? response : [response]
  let receivedEntries = 0

  const results = items.flatMap((item): Result[] => {
    if (!isRecord(item) || !Array.isArray(item.entries)) return []
    receivedEntries += item.entries.length
    return [
      {
        input: typeof item.input === 'string' ? item.input : '',
        entries: item.entries
          .map(parseEntry)
          .filter((entry) => entry !== undefined),
      },
    ]
  })

  const usable = results.some((result) => result.entries.length > 0)
  if (
    (items.length > 0 && results.length === 0) ||
    (receivedEntries > 0 && !usable)
  ) {
    throw unexpectedFormat()
  }
  return results
}
