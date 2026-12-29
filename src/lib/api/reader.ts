import { MAX_WORDS_AT_ONCE } from '@/lib/reader/reading'
import type { ReaderDto } from '@/server/api/reader/reader.schema'
import { client } from './client'
import { LocalDictionaryApi } from './dictionary'
import { errorHandler } from './error-handler'
import { cluster } from 'radashi'

export class ReaderApi {
  /** Cuts a text into words, with what the user knows of them. Null if it failed. */
  static async read(text: string): Promise<ReaderDto.Output | null> {
    const { data, error } = await client.api.reader.post({ text })
    return errorHandler<ReaderDto.Output | null>(null, data, error)
  }

  /** Finds the entries for each word, and what the user knows of them. Null if it failed. */
  static async findListed(words: string[]): Promise<ReaderDto.Found | null> {
    const all: ReaderDto.Found = { ids: [], words: [] }
    for (const some of cluster(words, MAX_WORDS_AT_ONCE)) {
      const { data, error } = await client.api.reader.words.post({
        words: some,
      })
      const found = errorHandler<ReaderDto.Found | null>(null, data, error)
      if (!found) return null
      all.ids.push(...found.ids)
      all.words.push(...found.words)
    }
    return all
  }

  /**
   * Adds words to the library as known, or takes that back. Returns how well each is known
   * afterwards, or null if it failed.
   */
  static async setKnown(
    phraseIds: number[],
    isKnown: boolean,
  ): Promise<ReaderDto.Levels | null> {
    const { data, error } = await client.api.reader.known.put({
      phraseIds,
      isKnown,
    })
    LocalDictionaryApi.forgetSearches()
    return errorHandler<ReaderDto.Levels | null>(null, data, error)
  }

  /** The texts that the user keeps, without their contents. Null if it failed. */
  static async getTexts(): Promise<ReaderDto.SavedText[] | null> {
    const { data, error } = await client.api.reader.texts.get()
    return errorHandler<ReaderDto.SavedText[] | null>(null, data, error)
  }

  /** Those that have what is searched. Null if it failed. */
  static async searchTexts(
    query: string,
  ): Promise<ReaderDto.FoundText[] | null> {
    const { data, error } = await client.api.reader.texts.search.get({
      query: { query },
    })
    return errorHandler<ReaderDto.FoundText[] | null>(null, data, error)
  }

  /** Null if it failed. */
  static async getText(id: number): Promise<ReaderDto.FullText | null> {
    const { data, error } = await client.api.reader.texts({ id }).get()
    return errorHandler<ReaderDto.FullText | null>(null, data, error)
  }

  /** What AI said about a saved text. Null if it failed. */
  static async getHelp(id: number): Promise<ReaderDto.Help | null> {
    const { data, error } = await client.api.reader.texts({ id }).help.get()
    return errorHandler<ReaderDto.Help | null>(null, data, error)
  }

  /** Whether nothing is left to do, which is also true if the text is gone. */
  static async addHelp(
    id: number,
    input: ReaderDto.HelpInput,
  ): Promise<boolean> {
    const { error } = await client.api.reader.texts({ id }).help.put(input)
    if (!error || error.status === 404) return true
    errorHandler(null, null, error)
    return false
  }

  /** Whether it is gone, also with its text. */
  static async deleteExplanation(
    id: number,
    sentence: string,
  ): Promise<boolean> {
    const { error } = await client.api.reader
      .texts({ id })
      .explanations.put({ sentence, explanation: null })
    if (!error || error.status === 404) return true
    errorHandler(null, null, error)
    return false
  }

  /** Words of the user from which AI can write a text. Null if it failed. */
  static async getMaterial(
    input: ReaderDto.MaterialInput,
  ): Promise<ReaderDto.Material | null> {
    const { data, error } = await client.api.reader.material.post(input)
    return errorHandler<ReaderDto.Material | null>(null, data, error)
  }

  /** The id of the text, which may have been there before, or why there is none. */
  static async addText(
    text: ReaderDto.NewText,
  ): Promise<number | 'full' | 'failed'> {
    const { data, error } = await client.api.reader.texts.post(text)
    if (error?.status === 409) return 'full'
    return errorHandler<number | 'failed'>('failed', data?.id, error)
  }

  /** Whether it was saved. */
  static async changeText(
    id: number,
    text: ReaderDto.Content,
  ): Promise<boolean> {
    const { error } = await client.api.reader.texts({ id }).put(text)
    if (error) errorHandler(null, null, error)
    return !error
  }

  /** Makes the text of the day one that stays. */
  static async keepText(id: number): Promise<'kept' | 'full' | 'failed'> {
    const { error } = await client.api.reader.texts({ id }).keep.put()
    if (!error) return 'kept'
    if (error.status === 409) return 'full'
    return errorHandler<'failed'>('failed', null, error)
  }

  /** Whether it was saved. */
  static async setFinished(id: number, isFinished: boolean): Promise<boolean> {
    const { error } = await client.api.reader
      .texts({ id })
      .finished.put({ isFinished })
    if (error) errorHandler(null, null, error)
    return !error
  }

  /** Whether they are gone. */
  static async removeTexts(ids: number[]): Promise<boolean> {
    const { error } = await client.api.reader.texts.delete.post({ ids })
    if (error) errorHandler(null, null, error)
    return !error
  }

  /** True if it is gone, even if it was before. */
  static async removeText(id: number): Promise<boolean> {
    const { error } = await client.api.reader.texts({ id }).delete()
    if (!error || error.status === 404) return true
    errorHandler(null, null, error)
    return false
  }
}
