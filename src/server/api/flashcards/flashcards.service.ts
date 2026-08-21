import db from '@/server/db/connection'
import { flashcardsTable } from '@/server/db/schema'
import type {
  DbQueryResultRelations,
  FindManyWhere,
} from '@/server/db/query-types'
import { presentKeysFor } from '@/server/db/query-types'
import { PhrasesService } from '../dictionary/phrases/phrases.service'
import { FsrsService } from '../fsrs/fsrs.service'
import { TagsService } from '../tags/tags.service'
import { normalizeQueryStringArray } from '../collection'
import type { FlashcardDto } from './flashcards.schema'

type _FlashcardGet = Promise<FlashcardDto.Row.Select | undefined>
type FlashcardQueryResult = DbQueryResultRelations<
  FlashcardDto.Row.Select,
  typeof FlashcardsService.queryFlashcard
>

export abstract class FlashcardsService {
  private static async mapDbToDtoFlashcard(
    flashcardRows: FlashcardQueryResult[],
  ): Promise<FlashcardDto.Row.Select[]> {
    if (!flashcardRows.length) return []

    return flashcardRows
      .filter(presentKeysFor<FlashcardQueryResult>()('phrasesTable'))
      .map((row) => {
        return {
          ...row,
          phrase: PhrasesService.mapDbToDtoPhrase(row.phrasesTable),
          tags: row.tagsTable ?? [],
          directions: row.flashcardDirectionsTable ?? [],
        }
      })
  }

  static async all(
    query: FlashcardDto.Input.Query,
    userId: string,
  ): Promise<FlashcardDto.Row.Select[]> {
    const { phraseQuery, tagNames } = query

    let tagQuery = normalizeQueryStringArray(tagNames)
    let hasPhraseQuery = (phraseQuery?.trim()?.length ?? 0) > 0
    let hasTagQuery = tagQuery.length > 0

    const whereClause: FindManyWhere<typeof db.query.flashcardsTable> = {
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

    const flashcardRows = await db.query.flashcardsTable.findMany({
      where: whereClause,
      with: {
        phrasesTable: true,
        tagsTable: hasTagQuery ? { where: { id: { in: tagIds } } } : true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    })

    return FlashcardsService.mapDbToDtoFlashcard(flashcardRows)
  }

  static async queryFlashcard(id: number, userId: string) {
    return db.query.flashcardsTable.findFirst({
      where: {
        id,
        userId,
      },
      with: {
        phrasesTable: true,
        tagsTable: true,
        flashcardDirectionsTable: true,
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
    payload: FlashcardDto.Input.Post,
    userId: string,
  ): _FlashcardGet {
    const phrase = await db.query.phrasesTable.findFirst({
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
      .insert(flashcardsTable)
      .values({
        phraseId: phrase.id,
        userId,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoNothing()

    const flashcard = await db.query.flashcardsTable.findFirst({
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
