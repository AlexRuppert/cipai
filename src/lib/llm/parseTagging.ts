import { tagKey, type Found, type TaggableWord } from '@/lib/tags/tagging'
import { isRecord, isText, unexpectedFormat } from './checks'

/** Longer ones are descriptions, not tags. */
const MAX_NEW_NAME_LENGTH = 30

export type TaggedWord = Pick<
  TaggableWord,
  'id' | 'charText' | 'pinyinText' | 'meaning'
>

export interface TaggingWishes {
  words: TaggedWord[]
  /** All tags that may be used. */
  tagNames: string[]
  maxNew: number
  /** New tags that the user did not want. */
  avoid: string[]
}

export const taggingRequest = ({
  words,
  tagNames,
  maxNew,
  avoid,
}: TaggingWishes) => ({
  tags: tagNames,
  vocabulary: words.map(({ charText, pinyinText, meaning }, index) => ({
    n: index + 1,
    word: charText,
    pinyin: pinyinText,
    meaning,
  })),
  maxNew,
  ...(maxNew && avoid.length && { avoid }),
})

function parseEmoji(value: unknown): string | undefined {
  if (!isText(value)) return undefined
  const emoji = value.trim()
  const isOne = [...new Intl.Segmenter().segment(emoji)].length === 1
  return isOne && /\p{Extended_Pictographic}|\p{RI}/u.test(emoji)
    ? emoji
    : undefined
}

function parseNewName(value: string): string | undefined {
  const name = value.trim().replaceAll(/\s+/g, ' ')
  const isUsable =
    name.length <= MAX_NEW_NAME_LENGTH &&
    /[\p{L}\p{N}]/u.test(name) &&
    !/\p{Cc}/u.test(name)
  return isUsable ? name : undefined
}

/** Tags with at least one of the words. What was not wanted is dropped. */
export function parseTagging(
  response: unknown,
  { words, tagNames, maxNew, avoid }: TaggingWishes,
): Found[] {
  if (!isRecord(response) || !Array.isArray(response.tags))
    throw unexpectedFormat()
  const exact = new Set(tagNames)
  const byKey = new Map(tagNames.map((name) => [tagKey(name), name]))
  const avoided = new Set(avoid.map(tagKey))
  let newCount = 0
  return response.tags.filter(isRecord).flatMap((tag) => {
    if (!isText(tag.name) || !Array.isArray(tag.words)) return []
    const wordIds = [
      ...new Set(tag.words.flatMap((n) => words[Number(n) - 1]?.id ?? [])),
    ]
    if (!wordIds.length) return []
    const existing = exact.has(tag.name)
      ? tag.name
      : byKey.get(tagKey(tag.name))
    if (existing !== undefined) return [{ name: existing, wordIds }]
    const name = parseNewName(tag.name)
    if (!name || avoided.has(tagKey(name)) || newCount >= maxNew) return []
    newCount++
    const emoji = parseEmoji(tag.emoji)
    return [{ name, ...(emoji && { emoji }), wordIds }]
  })
}
