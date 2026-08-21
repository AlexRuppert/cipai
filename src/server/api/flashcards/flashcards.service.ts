import db from '@/server/db/connection'
import { flashcards } from '@/server/db/schema'
import type {
  DbQueryResultRelations,
  FindManyWhere,
} from '@/server/db/query-types'
import { presentKeysFor } from '@/server/db/query-types'
import { PhrasesService } from '../dictionary/phrases/phrases.service'
import { FsrsService } from '../fsrs/fsrs.service'
import { TagsService } from '../tags/tags.service'
import { normalizeQueryStringArray } from '../collection'
import type {
  FlashcardGetResult,
  FlashcardPostInput,
  FlashcardSelect,
  FlashcardsQuery,
} from './flashcards.schema'

type _FlashcardGet = Promise<FlashcardGetResult | undefined>
type FlashcardQueryResult = DbQueryResultRelations<
  FlashcardSelect,
  typeof FlashcardsService.queryFlashcard
>

export abstract class FlashcardsService {
  private static async mapDbToDtoFlashcard(
    flashcardRows: FlashcardQueryResult[],
  ): Promise<FlashcardGetResult[]> {
    if (!flashcardRows.length) return []

    return flashcardRows
      .filter(presentKeysFor<FlashcardQueryResult>()('phrases'))
      .map((row) => {
        return {
          ...row,
          phrase: PhrasesService.mapDbToDtoPhrase(row.phrases),
          tags: row.tags ?? [],
          directions: row.flashcardDirections ?? [],
        }
      })
  }

  static async all(
    query: FlashcardsQuery,
    userId: string,
  ): Promise<FlashcardGetResult[]> {
    const { phraseQuery, tagNames } = query

    let tagQuery = normalizeQueryStringArray(tagNames)
    let hasPhraseQuery = (phraseQuery?.trim()?.length ?? 0) > 0
    let hasTagQuery = tagQuery.length > 0

    const whereClause: FindManyWhere<typeof db.query.flashcards> = {
      userId,
    }

    if (hasPhraseQuery) {
      let phrases = await PhrasesService.searchPhrases(phraseQuery!)
      let phraseIds = phrases.map((phrase) => phrase.id)
      whereClause.phraseId = { in: phraseIds }
    }
    let tagIds: number[] = []
    if (hasTagQuery) {
      let tags = await TagsService.getByNames(tagQuery, userId)
      tagIds = tags.map((tag) => tag.id)
    }

    //TODO

    const flashcardRows = await db.query.flashcards.findMany({
      where: whereClause,
      with: {
        phrases: true,
        tags: hasTagQuery ? { where: { id: { in: tagIds } } } : true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    })

    return FlashcardsService.mapDbToDtoFlashcard(flashcardRows)
  }

  static async queryFlashcard(id: number, userId: string) {
    return db.query.flashcards.findFirst({
      where: {
        id,
        userId,
      },
      with: {
        phrases: true,
        tags: true,
        flashcardDirections: true,
      },
    })
  }

  static async get(id: number, userId: string): _FlashcardGet {
    const flashcardRow = await FlashcardsService.queryFlashcard(id, userId)
    if (!flashcardRow) return undefined

    const mapped = await FlashcardsService.mapDbToDtoFlashcard([flashcardRow])
    return mapped[0]
  }

  static async create(
    payload: FlashcardPostInput,
    userId: string,
  ): _FlashcardGet {
    const phrase = await db.query.phrases.findFirst({
      where: {
        key: payload.phraseKey,
      },
      columns: {
        id: true,
      },
    })

    if (!phrase) return undefined

    const now = new Date()

    await db
      .insert(flashcards)
      .values({
        phraseId: phrase.id,
        userId,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoNothing()

    const flashcard = await db.query.flashcards.findFirst({
      where: {
        phraseId: phrase.id,
        userId,
      },
      columns: {
        id: true,
      },
    })

    if (!flashcard) return undefined

    await TagsService.attachTags(flashcard.id, payload.tagNames, userId)
    await FsrsService.create(flashcard.id)
    return FlashcardsService.get(flashcard.id, userId)
  }
  /*
  static async update(
    id: number,
    payload: FlashcardPutInput,
    userId: string,
  ): _FlashcardGet {
    const flashcard = await db.query.flashcards.findFirst({
      where: {
        id,
        userId,
      },
    })
    if (!flashcard) return undefined

    await db
      .delete(flashcardsToTags)
      .where(eq(flashcardsToTags.flashcardId, id))
    await FlashcardsService.attachTags(id, payload.tagNames)

    await db
      .update(flashcards)
      .set({
        updatedAt: new Date(),
      })
      .where(and(eq(flashcards.id, id), eq(flashcards.userId, userId)))

    return FlashcardsService.get(id, userId)
  }

  static async delete(id: number, userId: string): Promise<boolean> {
    const flashcard = await db.query.flashcards.findFirst({
      where: {
        id,
        userId,
      },
    })
    if (!flashcard) return false

    await db
      .delete(flashcards)
      .where(and(eq(flashcards.id, id), eq(flashcards.userId, userId)))

    return true
  }*/
}
