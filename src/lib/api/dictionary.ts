import type { App } from '@/server'
import { treaty } from '@elysia/eden'
import { cached, cachedBatch } from './item-cache'
const client = treaty<App>(window.location.origin)

const TTL = {
  characters: 5 * 60 * 1000,
  charactersPinyin: 5 * 60 * 1000,
  search: 5 * 60 * 1000,
  phrases: 5 * 60 * 1000,
  phrasesIds: 5 * 60 * 1000,
}

import { errorHandler } from './error-handler'
import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'

export class LocalDictionaryApi {
  static async getCharacters(query: string[]) {
    const map = await cachedBatch(
      'dict/characters',
      TTL.characters,
      query,
      async (missing) => {
        const { data, error } = await client.api.dictionary.characters.get({
          query: { q: missing },
        })
        return errorHandler([], data, error) ?? []
      },
    )
    return query.map((k) => map[k])
  }
  static async getCharactersPinyin(chars: string[]) {
    const map = await cachedBatch(
      'dict/charactersPinyin',
      TTL.charactersPinyin,
      chars,
      async (missing) => {
        const { data, error } =
          await client.api.dictionary.charactersPinyin.get({
            query: { chars: missing },
          })
        return errorHandler([], data, error) ?? []
      },
    )
    return chars.map((k) => map[k])
  }
  static async search(query: string) {
    const { data, error } = await client.api.dictionary.search.get({
      query: {
        q: query,
      },
    })
    return errorHandler<PhraseDto.Output.Get[]>([], data, error)
  }
  static async getPhrases(keys: string[]) {
    const map = await cachedBatch(
      'dict/phrases',
      TTL.phrases,
      keys,
      async (missing) => {
        const { data, error } = await client.api.dictionary.phrases.get({
          query: { q: missing },
        })
        return errorHandler([], data, error) ?? []
      },
    )
    return keys.map((k) => map[k])
  }
  static async addPhrases(phrases: PhraseDto.Input.Post[]) {
    const { data, error } = await client.api.dictionary.phrases.post({
      phrases: phrases,
    })
    return errorHandler<{ id: number; key: string }[]>([], data, error)
  }
  static async phrasesIdsByKeys(keys: string[]) {
    const map = await cachedBatch(
      'dict/phrases/ids',
      TTL.phrasesIds,
      keys,
      async (missing) => {
        const { data, error } = await client.api.dictionary.phrases.ids.get({
          query: { keys: missing },
        })
        return errorHandler([], data, error) ?? []
      },
    )
    return keys.map((k) => map[k])
  }
}
