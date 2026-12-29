import type { CharactersDto } from '@/server/api/characters/characters.schema'
import { client } from './client'

export class CharactersApi {
  /** The characters of the user's words. Null if it failed; the screens say so themselves. */
  static async overview(): Promise<CharactersDto.Overview | null> {
    const { data } = await client.api.characters.get()
    return data ?? null
  }

  /** What the training can ask about. Null if it failed, as above. */
  static async trainable(): Promise<CharactersDto.Trainable | null> {
    const { data } = await client.api.characters.training.get()
    return data ?? null
  }

  /** Questions about these characters, in this order. Null if it failed, as above. */
  static async round(chars: string[]): Promise<CharactersDto.Round | null> {
    const { data } = await client.api.characters.training.round.get({
      query: { chars: chars.join('') },
    })
    return data ?? null
  }

  /** What the training of common parts asks with. Null if it failed, as above. */
  static async parts(): Promise<CharactersDto.Parts | null> {
    const { data } = await client.api.characters.parts.get()
    return data ?? null
  }

  /** Those the user can read. Null if it failed, which needs no message. */
  static async known(): Promise<CharactersDto.Known | null> {
    const { data } = await client.api.characters.known.get()
    return data ?? null
  }
}
