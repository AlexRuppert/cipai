import { LocalDictionaryApi } from '@/lib/api/dictionary'
import type { LookedUp } from '@/lib/transfer/looked-up.svelte'
import type { ReaderDto } from '@/server/api/reader/reader.schema'
import { isUnsaved } from './suggested-words'

/**
 * Saves the words that only AI knows as entries for everyone. Returns all of them as they are in the
 * dictionary, or null if that failed; then it can be tried again.
 */
export async function saveUnsaved(
  words: ReaderDto.Word[],
  lookedUp: LookedUp,
  /** Looks all words of the screen up again, and returns whether it worked. */
  lookUpAgain: () => Promise<boolean>,
): Promise<ReaderDto.Word[] | null> {
  const missing = words.filter(isUnsaved)
  if (!missing.length) return words
  const saved = await LocalDictionaryApi.addPhrases(
    missing.map((word) => ({
      ...word,
      definitions: word.definitions ?? [],
      segments: [],
    })),
  )
  if (!saved.length) return null
  LocalDictionaryApi.forgetSearches()
  if (!(await lookUpAgain())) return null
  return words.flatMap((word) =>
    isUnsaved(word)
      ? (lookedUp
          .readingsOf(word.charText)
          .find(({ key }) => key === word.key) ?? [])
      : word,
  )
}
