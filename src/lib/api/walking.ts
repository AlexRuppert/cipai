import type { WalkingDto } from '@/server/api/walking/walking.schema'
import { client } from './client'

export class WalkingApi {
  /** The words of a new round. Null if it failed; the screen says so itself. */
  static async round(
    query: WalkingDto.Query,
  ): Promise<WalkingDto.Word[] | null> {
    const { data } = await client.api.walking.round.get({ query })
    return data ?? null
  }

  /** The saved texts in which AI has not translated all sentences. Null if it failed; the texts are only not marked then. */
  static async unprepared(): Promise<WalkingDto.Unprepared[] | null> {
    const { data } = await client.api.walking.unprepared.get()
    return data ?? null
  }

  /** What is heard of a text. Null if it failed or the text is gone. */
  static async text(id: number): Promise<WalkingDto.Text | null> {
    const { data } = await client.api.walking.text({ id }).get()
    return data ?? null
  }
}
