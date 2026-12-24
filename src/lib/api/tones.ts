import type { TonesDto } from '@/server/api/tones/tones.schema'
import { client } from './client'

export class TonesApi {
  /** Words to train with. Null if it failed; the screen says so itself. */
  static async words(): Promise<TonesDto.Word[] | null> {
    const { data } = await client.api.tones.words.get()
    return data ?? null
  }

  /** What these words sound like in other tones. Null if it failed, which needs no message. */
  static async alike(ids: number[]): Promise<TonesDto.Alike | null> {
    const { data } = await client.api.tones.alike.get({ query: { ids } })
    return data ?? null
  }
}
