import type { TagDto } from '@/server/api/tags/tags.schema'
import { client } from './client'
import { errorHandler } from './error-handler'

export class TagsApi {
  static async list(name?: string): Promise<TagDto.Output.Get[]> {
    return (await TagsApi.load(name)) ?? []
  }

  /** Null if it failed, which `list` does not tell apart from having no tags. */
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

  static async remove(id: number): Promise<boolean> {
    const { error } = await client.api.tags({ id }).delete()
    if (error) {
      errorHandler(false, null, error)
      return false
    }
    return true
  }
}
