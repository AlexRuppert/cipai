import type { WordListDto } from '@/server/api/word-lists/word-lists.schema'
import { cluster } from 'radashi'

export type HskLevel = 1 | 2 | 3 | 4

/** The ready-made lists. The numbers are here so that the words load only when needed. */
export const HSK_LISTS: { level: HskLevel; name: string; words: number }[] = [
  { level: 1, name: 'HSK 1', words: 294 },
  { level: 2, name: 'HSK 2', words: 197 },
  { level: 3, name: 'HSK 3', words: 487 },
  { level: 4, name: 'HSK 4', words: 972 },
]
const PART_SIZE = 25

/** A new list with the words of a level, the most frequent first, in small sections. */
export async function createHskList(
  level: HskLevel,
): Promise<WordListDto.Input.Post> {
  const { default: levels } = await import('@/assets/data/hsk/words.json')
  return {
    name: `HSK ${level}`,
    words: cluster(levels[level], PART_SIZE).flatMap((part, index) =>
      part.map((word) => {
        const [charText, pinyinText] = word.split(' ')
        return { charText, pinyinText, section: `Part ${index + 1}` }
      }),
    ),
  }
}
