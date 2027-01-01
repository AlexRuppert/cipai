import type { ReaderDto } from '@/server/api/reader/reader.schema'
import { ReaderApi } from '../api/reader'
import { hardKey } from './words'

export type WalkEntries = ReadonlyMap<string, ReaderDto.Word>

/** The dictionary entries of words by their `hardKey`. Null if they could not be loaded. */
export async function loadWalkEntries(
  keys: string[],
): Promise<WalkEntries | null> {
  if (!keys.length) return new Map()
  const texts = [...new Set(keys.map((key) => key.split('|')[0]!))]
  const found = await ReaderApi.findListed(texts)
  return found && new Map(found.words.map((word) => [hardKey(word), word]))
}
