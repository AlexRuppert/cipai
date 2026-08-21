import type { App } from '@/server'
import { treaty } from '@elysia/eden'

const client = treaty<App>(window.location.origin)

import { errorHandler } from './error-handler'
export class LocalDictionaryApi {
  static async getCharacters(query: string[]) {
    let { data, error } = await client.api.dictionary.characters.get({
      query: {
        q: query,
      },
    })
    data = errorHandler([], data, error)
    return data
  }
  static async search(query: string) {
    let { data, error } = await client.api.dictionary.search.get({
      query: {
        q: query,
      },
    })
    data = errorHandler([], data, error)
    return data
  }
  static async getPhrases(keys: string[]) {
    let { data, error } = await client.api.dictionary.phrases.get({
      query: {
        q: keys,
      },
    })
    data = errorHandler([], data, error)
    return data
  }
  static async phraseExists(key: string) {
    return (await this.getPhrases([key])).length > 0
  }
}
