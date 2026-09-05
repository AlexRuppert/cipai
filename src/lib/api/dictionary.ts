import type { App } from '@/server'
import { treaty } from '@elysia/eden'

const client = treaty<App>(window.location.origin)

import { errorHandler } from './error-handler'
import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'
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
  static async getCharactersPinyin(chars: string[]) {
    let { data, error } = await client.api.dictionary.charactersPinyin.get({
      query: {
        chars: chars,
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
  static async addPhrases(phrases: PhraseDto.Input.Post[]) {
    let { data, error } = await client.api.dictionary.phrases.post({
      phrases: phrases,
    })
    data = errorHandler([], data, error)
    return data
  }
  static async phrasesIdsByKeys(keys: string[]) {
    let { data, error } = await client.api.dictionary.phrases.ids.get({
      query: { keys: keys },
    })
    data = errorHandler([], data, error)
    return data
  }
}
