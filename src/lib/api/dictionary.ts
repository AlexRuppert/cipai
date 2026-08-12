import type { App } from '@/server'
import { treaty } from '@elysia/eden'
import type { Word } from '../dictionary/word'

const client = treaty<App>(window.location.origin)

import { errorHandler } from './utils'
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
}
