import { ReaderApi } from '@/lib/api/reader'
import { statusOf } from '@/lib/reader/reading'
import type { ReaderDto } from '@/server/api/reader/reader.schema'
import { pairOf } from './mix-ups'

export type PairEntries = ReadonlyMap<string, ReaderDto.Word>

/** The dictionary entries of these pairs by their Hanzi. Null if they could not be loaded. */
export async function loadPairEntries(
  keys: string[],
): Promise<PairEntries | null> {
  const texts = [...new Set(keys.flatMap(pairOf))]
  if (!texts.length) return new Map()
  const found = await ReaderApi.findListed(texts)
  if (!found) return null
  const byId = new Map(found.words.map((word) => [word.id, word]))
  return new Map(
    texts.flatMap((text, index) => {
      const words = (found.ids[index] ?? []).flatMap((id) => byId.get(id) ?? [])
      // the reading that the user learns, or else the usual one
      const own = words.find((word) => statusOf(word) !== 'new')
      const entry = own ?? words[0]
      return entry ? [[text, entry] as const] : []
    }),
  )
}
