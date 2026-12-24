import type { ReaderDto } from '@/server/api/reader/reader.schema'
import { client } from './client'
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

  /** Whether it was saved. */
  static async setKnown(
    phraseIds: number[],
    isKnown: boolean,
  ): Promise<boolean> {
    const { error } = await client.api.reader.known.put({ phraseIds, isKnown })
    if (error) errorHandler(null, null, error)
    return !error
  }
}
