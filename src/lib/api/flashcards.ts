import type { App } from '@/server'
import { treaty } from '@elysia/eden'

const client = treaty<App>(window.location.origin)

import { errorHandler } from './utils'
import type { PhrasesGetResult } from '@/server/api/dictionary/phrases/phrases.schema'
import { getKey } from '../dictionary/dictionary'
export class FlashcardsApi {
  static async createFlashcard(phrase: PhrasesGetResult) {
    if (phrase.source === 'LLM') {
      //update...
      //TODO update the phrase in the database with the new source and other details
    }

    const phraseKey = getKey(phrase.charText, phrase.pinyinText)
    let { data, error } = await client.api.flashcards.post({
      phraseKey,
    })
    data = errorHandler(null, data, error)
    return data
  }

  static async getFlashcards(phraseQuery: string, tagNames?: string[]) {
    let { data, error } = await client.api.flashcards.get({
      query: {
        phraseQuery,
        tagNames,
      },
    })
    data = errorHandler(null, data, error)
    return data
  }
}
