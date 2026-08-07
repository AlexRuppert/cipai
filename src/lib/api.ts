import type { Character } from '@/lib/dictionary/character'
import type { App } from '@/server'
import { treaty } from '@elysia/eden'
import type { Word } from './dictionary/word'

const client = treaty<App>(window.location.origin)

export class DictionaryApi {
  static async getCharacters(query: string[]): Promise<Character[]> {
    const { data, error } = await client.api.dictionary.characters.get({
      query: {
        q: query,
      },
    })
    if (error) {
      throw new Error('' + error.value)
    }
    return data
  }

  static async getWords(query: string[]): Promise<Word[]> {
    const { data, error } = await client.api.dictionary.words.get({
      query: {
        q: query,
      },
    })
    if (error) {
      throw new Error('' + error.value)
    }
    return data
  }
  static async search(query: string): Promise<(Character | Word)[]> {
    const { data, error } = await client.api.dictionary.search.get({
      query: {
        q: query,
      },
    })
    if (error) {
      throw new Error('' + error.value)
    }
    return data
  }
}
