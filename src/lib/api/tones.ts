import type { TonesDto } from '@/server/api/tones/tones.schema'
import { client } from './client'

export class TonesApi {
  /** Words to train with. Null if it failed; the screen says so itself. */
  static async words(): Promise<TonesDto.Word[] | null> {
    const { data } = await client.api.tones.words.get()
    return data ?? null
  }
}
