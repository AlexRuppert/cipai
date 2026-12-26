import type { Found } from '@/lib/tags/tagging'
import { invoke } from './ai'
import { parseTagging, taggingRequest, type TaggingWishes } from './parseTagging'
import { systemPrompts } from './systemPrompts'

/** Enough for 40 words with a few tags each; what is not used costs nothing. */
const MAX_TOKENS = 1200

export async function tagWords(wishes: TaggingWishes): Promise<Found[]> {
  const answer = await invoke(
    systemPrompts.tagWords,
    JSON.stringify(taggingRequest(wishes)),
    MAX_TOKENS,
  )
  return parseTagging(answer, wishes)
}
