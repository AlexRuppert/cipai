import type { SuggestionsDto } from '@/server/api/suggestions/suggestions.schema'
import { client } from './client'
import { errorHandler } from './error-handler'

export class SuggestionsApi {
  // Both lists are only an addition to a screen, so a failure needs no message.

  /** Useful words that the user does not have, the best first. Null if it failed. */
  static async list(): Promise<SuggestionsDto.List | null> {
    const { data } = await client.api.suggestions.get()
    return data ?? null
  }

  /**
   * The user's words with a character, and frequent others. `withItself` includes the
   * character as a word of its own. Null if it failed.
   */
  static async wordsWith(
    char: string,
    pinyin: string,
    withItself: boolean,
  ): Promise<SuggestionsDto.Character | null> {
    const { data } = await client.api.suggestions.character.get({
      query: { char, pinyin, withItself },
    })
    return data ?? null
  }

  /** Hides a word for a while, or takes that back. Whether it was saved. */
  static async setSkipped(
    phraseId: number,
    isSkipped: boolean,
  ): Promise<boolean> {
    const { error } = await client.api.suggestions.skipped.put({
      phraseId,
      isSkipped,
    })
    if (error) errorHandler(null, null, error)
    return !error
  }
}
