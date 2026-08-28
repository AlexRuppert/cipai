import type { App } from '@/server'
import { treaty } from '@elysia/eden'

const client = treaty<App>(window.location.origin)

import { errorHandler } from './error-handler'
import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'
import { getKey } from '../dictionary/dictionary'
export class FlashcardsApi {
  static async createFlashcard(
    phrase: PhraseDto.Output.Get,
    tagNames?: string[],
  ) {
    if (phrase.source === 'LLM') {
      //update...
      //TODO update the phrase in the database with the new source and other details
    }

    const phraseKey = getKey(phrase.charText, phrase.pinyinText)
    let { data, error } = await client.api.flashcards.post({
      phraseKey,
      tagNames,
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

  static async getScheduledFlashcards(dueInDays = 2, limit = 20) {
    let { data, error } = await client.api.flashcards.scheduled.get({
      query: {
        dueInDays,
        limit,
      },
    })
    data = errorHandler([], data, error)
    return data
  }

  static async assignTags(flashcardId: number, tagIds: number[]) {
    let { data, error } = await client.api
      .flashcards({ id: flashcardId })
      .tags.post({ tagIds })
    data = errorHandler(null, data, error)
    return data
  }

  static async removeTags(flashcardId: number, tagIds: number[]) {
    let { data, error } = await client.api
      .flashcards({ id: flashcardId })
      .tags.delete({ tagIds })
    data = errorHandler(null, data, error)
    return data
  }
}
