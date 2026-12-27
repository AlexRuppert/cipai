import type { TagDto } from '@/server/api/tags/tags.schema'
import { client } from './client'
import { errorHandler } from './error-handler'

export class TagsApi {
  /** Null if it failed, unlike a user without tags. */
  static async load(name?: string): Promise<TagDto.Output.Get[] | null> {
    const { data, error } = await client.api.tags.get({
      query: {
        name,
      },
    })
    return errorHandler<TagDto.Output.Get[] | null>(null, data, error)
  }

  static async create(
    payload: TagDto.Input.Post,
  ): Promise<TagDto.Output.Get | null> {
    let { data, error } = await client.api.tags.post(payload)
    data = errorHandler(null, data, error)
    return data
  }

  static async update(
    id: number,
    payload: TagDto.Input.Put,
  ): Promise<TagDto.Output.Get | null> {
    let { data, error } = await client.api.tags({ id }).put(payload)
    data = errorHandler(null, data, error)
    return data
  }

  /** The cards that had the tag, for `assignToCards`. Null if it failed. */
  static async remove(id: number): Promise<number[] | null> {
    const { data, error } = await client.api.tags({ id }).delete()
    if (error) return errorHandler(null, null, error)
    // no content if the tag was gone already
    return data && typeof data === 'object' ? data.flashcardIds : []
  }

  /**
   * Gives the words of these tags the tag `into` and deletes the others. Returns the
   * deleted ones, for `assignToCards`, and the cards that got the tag. Null if it failed.
   */
  static async merge(
    ids: number[],
    into: number,
  ): Promise<TagDto.Output.Merged | null> {
    const { data, error } = await client.api.tags.merge.post({ ids, into })
    return errorHandler<TagDto.Output.Merged | null>(null, data, error)
  }

  static async assignToCards(
    tags: TagDto.Input.Assign['tags'],
  ): Promise<boolean> {
    const { error } = await client.api.tags.assign.post({ tags })
    if (error) errorHandler(null, null, error)
    return !error
  }
}
