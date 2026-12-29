import type { SuggestedWord } from '@/lib/word-lists/suggested-words'
import type { ReaderDto } from '@/server/api/reader/reader.schema'
import { invoke } from './ai'
import { parseSuggestedWords, suggestedWordsRequest } from './parseSuggestedWords'

/** Enough for 30 words; what is not used costs nothing. */
const MAX_TOKENS = 1200

export async function suggestWords(
  situation: string,
  material: ReaderDto.Material,
  not: SuggestedWord[],
) {
  const request = suggestedWordsRequest(situation, material, not)
  return parseSuggestedWords(
    await invoke('suggestWords', JSON.stringify(request), MAX_TOKENS),
    not,
  )
}
