import type { App } from '@/server/app'
import type { TagDto } from '@/server/api/tags/tags.schema'
import { treaty } from '@elysia/eden'
import { errorHandler } from './error-handler'

const client = treaty<App>(window.location.origin)

export class TagsApi {
  static async list(name?: string): Promise<TagDto.Output.Get[]> {
    const { data, error } = await client.api.tags.get({
      query: {
        name,
      },
    })
    return errorHandler<TagDto.Output.Get[]>([], data, error)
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
