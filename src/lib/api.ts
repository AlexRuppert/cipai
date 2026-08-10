import { toaster } from '@/components/Toaster.svelte'
import type { Character } from '@/lib/dictionary/character'
import type { App } from '@/server'
import { treaty } from '@elysia/eden'
import type { Word } from './dictionary/word'

const client = treaty<App>(window.location.origin)

function errorHandler<T>(
  defaultValue: T,
  data: any,
  error?: { status: number; value?: any } | null,
): T {
  if (error) {
    let title = 'Error'
    let description = `Error ${error.status}: ${error.value || 'Unknown error'}`
    toaster.error({
      title,
      description,
    })
    return defaultValue
  }
  if (data === undefined || data === null) {
    return defaultValue
  }
  return data
}

export class DictionaryApi {
  static async getCharacters(query: string[]): Promise<Character[]> {
    let { data, error } = await client.api.dictionary.characters.get({
      query: {
        q: query,
      },
    })
    data = errorHandler([], data, error)
    return data
  }

  static async getWords(query: string[]): Promise<Word[]> {
    let { data, error } = await client.api.dictionary.words.get({
      query: {
        q: query,
      },
    })
    data = errorHandler([], data, error)
    return data
  }
  static async search(query: string): Promise<(Character | Word)[]> {
    let { data, error } = await client.api.dictionary.search.get({
      query: {
        q: query,
      },
    })
    data = errorHandler([], data, error)
    return data
  }
}
