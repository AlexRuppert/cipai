import type { WordListDto } from '@/server/api/word-lists/word-lists.schema'
import type { ListWord } from '@/lib/word-lists/word-lists'
import { client } from './client'
import { errorHandler } from './error-handler'

type Failure = { status: unknown; value?: unknown } | null

/** Whether it worked; otherwise the user is told why not. */
function hasWorked(error: Failure): boolean {
  if (error) errorHandler(null, null, error)
  return !error
}

/** After a change, load the store in `stores/word-lists.ts` again. */
export class WordListsApi {
  /** All lists and sections, in no order. Null if it failed. */
  static async load(): Promise<WordListDto.Output.List[] | null> {
    const { data, error } = await client.api['word-lists'].get()
    return errorHandler<WordListDto.Output.List[] | null>(null, data, error)
  }

  /** The words of a list and its sections. `gone` if there is no such list. */
  static async getWords(
    id: number,
  ): Promise<WordListDto.Output.Word[] | 'gone' | null> {
    const { data, error } = await client.api['word-lists']({ id }).words.get()
    if (error?.status === 404) return 'gone'
    return errorHandler<WordListDto.Output.Word[] | null>(null, data, error)
  }

  /** The id of the new list. Null if it failed. */
  static async create(list: WordListDto.Input.Post): Promise<number | null> {
    const { data, error } = await client.api['word-lists'].post(list)
    return errorHandler<number | null>(null, data?.id, error)
  }

  static async change(
    id: number,
    list: WordListDto.Input.Put,
  ): Promise<boolean> {
    const { error } = await client.api['word-lists']({ id }).put(list)
    return hasWorked(error)
  }

  /** With its sections. True if it is gone, even if it was before. */
  static async remove(id: number): Promise<boolean> {
    const { error } = await client.api['word-lists']({ id }).delete()
    return error?.status === 404 || hasWorked(error)
  }

  static async addWords(
    id: number,
    words: WordListDto.Input.Word[],
  ): Promise<boolean> {
    const { error } = await client.api['word-lists']({ id }).words.post({
      words,
    })
    return hasWorked(error)
  }

  static async removeWords(id: number, wordIds: number[]): Promise<boolean> {
    const { error } = await client.api['word-lists']({ id }).words.delete({
      wordIds,
    })
    return hasWorked(error)
  }

  /** To the end of another list or section. */
  static async moveWords(
    id: number,
    wordIds: number[],
    to: number,
  ): Promise<boolean> {
    const { error } = await client.api['word-lists']({ id }).words.move.put({
      wordIds,
      to,
    })
    return hasWorked(error)
  }

  /** Stores which entry a word of the list means. */
  static async setReading(
    id: number,
    wordId: number,
    { charText, pinyinText }: ListWord,
  ): Promise<boolean> {
    const { error } = await client.api['word-lists']({ id }).words.reading.put({
      wordId,
      charText,
      pinyinText,
    })
    return hasWorked(error)
  }

  /** The lists and sections that an entry is in. Null if it failed. */
  static async getMemberships({
    charText,
    pinyinText,
  }: ListWord): Promise<WordListDto.Output.Membership[] | null> {
    const { data, error } = await client.api['word-lists'].of.get({
      query: { charText, pinyinText },
    })
    return errorHandler<WordListDto.Output.Membership[] | null>(
      null,
      data,
      error,
    )
  }
}
