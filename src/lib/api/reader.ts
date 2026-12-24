import type { ReaderDto } from '@/server/api/reader/reader.schema'
import { client } from './client'
import { LocalDictionaryApi } from './dictionary'
import { errorHandler } from './error-handler'

export class ReaderApi {
  /** Cuts a text into words, with what the user knows of them. Null if it failed. */
  static async read(text: string): Promise<ReaderDto.Output | null> {
    const { data, error } = await client.api.reader.post({ text })
    return errorHandler<ReaderDto.Output | null>(null, data, error)
  }

  /** Finds the entries for each word, and what the user knows of them. Null if it failed. */
  static async findListed(words: string[]): Promise<ReaderDto.Found | null> {
    const { data, error } = await client.api.reader.words.post({ words })
    return errorHandler<ReaderDto.Found | null>(null, data, error)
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

  /** The texts that the user keeps. Null if it failed. */
  static async getTexts(): Promise<ReaderDto.SavedText[] | null> {
    const { data, error } = await client.api.reader.texts.get()
    return errorHandler<ReaderDto.SavedText[] | null>(null, data, error)
  }

  /** The id of the text, which may have been there before, or why there is none. */
  static async addText(
    text: ReaderDto.Content,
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

  /** True if it is gone, even if it was before. */
  static async removeText(id: number): Promise<boolean> {
    const { error } = await client.api.reader.texts({ id }).delete()
    if (!error || error.status === 404) return true
    errorHandler(null, null, error)
    return false
  }
}
