import type { App } from '@/server/app'
import { treaty } from '@elysia/eden'

const client = treaty<App>(window.location.origin)

import { errorHandler } from './error-handler'
import { LocalDictionaryApi } from './dictionary'
import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'
import { getKey } from '../dictionary/dictionary'
import { assign } from 'radashi'
export class FlashcardsApi {
  static async createFlashcard(
    phrase: PhraseDto.Output.Get,
    tagNames?: string[],
  ) {
    const phraseKey = getKey(phrase.charText, phrase.pinyinText)
    let phrasesIds = await LocalDictionaryApi.phrasesIdsByKeys([phraseKey])

    const phraseExists = phrasesIds?.length > 0
    if (!phraseExists) {
      const phraseForInsert = assign(phrase, {
        definitions: phrase.definitions ?? [],
        segments:
          phrase.segments?.map((segment) =>
            assign(segment, {
              definitions: segment.definitions ?? [],
            }),
          ) ?? [],
      }) satisfies Parameters<typeof LocalDictionaryApi.addPhrases>[0][number]
      phrasesIds = (
        await LocalDictionaryApi.addPhrases([phraseForInsert])
      ).filter((p) => p.key === phraseKey)
    }

    let phraseId = phrasesIds?.[0]?.id
    if (phrasesIds.length === 0) return null

    let { data, error } = await client.api.flashcards.post({
      phraseId,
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
