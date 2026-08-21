import type { App } from '@/server'
import type {
  TagGetResult,
  TagPostInput,
  TagPutInput,
} from '@/server/api/tags/tags.schema'
import { treaty } from '@elysia/eden'
import { errorHandler } from './error-handler'

const client = treaty<App>(window.location.origin)

export class TagsApi {
  static async list(name?: string): Promise<TagGetResult[]> {
    let { data, error } = await client.api.tags.get({
      query: {
        name,
      },
    })
    data = errorHandler([], data, error)
    return data
  }

  static async create(payload: TagPostInput): Promise<TagGetResult | null> {
    let { data, error } = await client.api.tags.post(payload)
    data = errorHandler(null, data, error)
    return data
  }

  static async update(
    id: number,
    payload: TagPutInput,
  ): Promise<TagGetResult | null> {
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
