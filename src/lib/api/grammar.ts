import type { OwnSentence, SavedSentence } from '@/lib/grammar/own-sentences'
import type { StateChange } from '@/lib/grammar/states'
import type { GrammarDto } from '@/server/api/grammar/grammar.schema'
import { client } from './client'
import { errorHandler } from './error-handler'

export class GrammarApi {
  /** Null if it failed. */
  static async states(): Promise<GrammarDto.PointState[] | null> {
    const { data, error } = await client.api.grammar.states.get()
    return errorHandler<GrammarDto.PointState[] | null>(null, data, error)
  }

  /** All states afterwards, or null if it failed. */
  static async change(
    changes: StateChange[],
  ): Promise<GrammarDto.PointState[] | null> {
    const { data, error } = await client.api.grammar.states.put({ changes })
    return errorHandler<GrammarDto.PointState[] | null>(null, data, error)
  }

  /** Those that AI wrote for this user, the oldest first. Null if it failed. */
  static async sentences(): Promise<SavedSentence[] | null> {
    const { data, error } = await client.api.grammar.sentences.get()
    return errorHandler<SavedSentence[] | null>(null, data, error)
  }

  /** Those that were added: not those that were there already or had no room. Null if it failed. */
  static async addSentences(
    sentences: OwnSentence[],
  ): Promise<SavedSentence[] | null> {
    const { data, error } = await client.api.grammar.sentences.post({
      sentences,
    })
    return errorHandler<SavedSentence[] | null>(null, data, error)
  }

  /** True also if it was gone already. */
  static async removeSentence(id: number): Promise<boolean> {
    const { error } = await client.api.grammar.sentences({ id }).delete()
    if (!error || error.status === 404) return true
    return errorHandler(false, null, error)
  }
}
