import type { ListeningDto } from '@/server/api/listening/listening.schema'
import { client } from './client'

export class ListeningApi {
  /** Pairs of words to tell apart. Null if it failed; the screen says so itself. */
  static async pairs(): Promise<ListeningDto.Pair[] | null> {
    const { data } = await client.api.listening.pairs.get()
    return data ?? null
  }
}
