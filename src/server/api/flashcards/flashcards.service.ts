import db from '@/server/db/connection'
import { flashcardDirectionsTable, flashcardsTable } from '@/server/db/schema'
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
import { eq, isNull } from 'drizzle-orm/sqlite-core/expressions'
import { omit } from 'radashi'

type FlashcardQueryResult = DbQueryResultRelations<
  FlashcardDto.Row.Select,
  typeof FlashcardsService.queryFlashcard
>

export abstract class FlashcardsService {
  private static async mapDbToDtoFlashcard(
    flashcardRows: FlashcardQueryResult[],
  ): Promise<FlashcardDto.Output.Get[]> {
    if (!flashcardRows.length) return []

    return flashcardRows
      .filter(presentKeysFor<FlashcardQueryResult>()('phrasesTable'))
      .map((row) => {
        return {
          ...row,
          phrase: PhrasesService.mapDbToDtoPhrase(row.phrasesTable),
          tags: row.tagsTable ?? [],
          directions:
            row.flashcardDirectionsTable?.toSorted((a, b) =>
              a.direction.localeCompare(b.direction),
            ) ?? [],
        }
      })
  }

  static async all(
    query: FlashcardDto.Input.Query,
    userId: string,
  ): Promise<FlashcardDto.Output.Get[]> {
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
        phrasesTable: {
          with: {
            phrasesToSegmentsTable: {
              with: {
                phrases: true,
              },
            },
          },
        },
        tagsTable: hasTagQuery ? { where: { id: { in: tagIds } } } : true,
        flashcardDirectionsTable: true,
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
        phrasesTable: {
          with: {
            phrasesToSegmentsTable: {
              with: {
                phrases: true,
              },
            },
          },
        },
        tagsTable: true,
        flashcardDirectionsTable: true,
      },
    })
  }

  static async get(
    id: number,
    userId: string,
  ): Promise<FlashcardDto.Output.Get | undefined> {
    const flashcardRow = await FlashcardsService.queryFlashcard(id, userId)
    if (!flashcardRow) return undefined

    const mapped = await FlashcardsService.mapDbToDtoFlashcard([flashcardRow])
    return mapped[0]
  }

  static async create(
    payload: FlashcardDto.Input.Post,
    userId: string,
  ): Promise<FlashcardDto.Output.Get | undefined> {
    const phrase = await db.query.phrasesTable.findFirst({
      where: {
        id: payload.phraseId,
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

  static async assignTags(
    id: number,
    tagIds: number[],
    userId: string,
  ): Promise<FlashcardDto.Output.Get | undefined> {
    const flashcard = await db.query.flashcardsTable.findFirst({
      where: { id, userId },
      columns: { id: true },
    })
    if (!flashcard) return undefined

    await TagsService.attachTagsByIds(id, tagIds, userId)
    return FlashcardsService.get(id, userId)
  }

  static async removeTags(
    id: number,
    tagIds: number[],
    userId: string,
  ): Promise<FlashcardDto.Output.Get | undefined> {
    const flashcard = await db.query.flashcardsTable.findFirst({
      where: { id, userId },
      columns: { id: true },
    })
    if (!flashcard) return undefined

    await TagsService.detachTagsByIds(id, tagIds, userId)
    return FlashcardsService.get(id, userId)
  }

  static async fixFlashcards() {
    const sq = db
      .select({
        id: flashcardsTable.id,
        flashcardDirectionsTableDirection: flashcardDirectionsTable.direction,
      })
      .from(flashcardsTable)
      .leftJoin(
        flashcardDirectionsTable,
        eq(flashcardsTable.id, flashcardDirectionsTable.flashcardId),
      )
      .as('sq')

    const flashcardsWithoutDirections = await db
      .selectDistinct({ id: sq.id })
      .from(sq)
      .where(isNull(sq.flashcardDirectionsTableDirection))

    for (const { id } of flashcardsWithoutDirections) {
      await FsrsService.create(id)
    }
    console.log(flashcardsWithoutDirections)
  }

  static async getScheduled(
    userId: string,
    dueInDays = 2,
    limit = 20,
  ): Promise<FlashcardDto.Output.Get[]> {
    const now = new Date()
    const maxDueAt = new Date(now)
    maxDueAt.setDate(maxDueAt.getDate() + dueInDays)

    const dueFlashcardIds = await db.query.flashcardDirectionsTable.findMany({
      where: {
        isActive: true,
        due: {
          lte: maxDueAt,
        },
      },
      columns: {
        flashcardId: true,
        due: true,
      },
      orderBy: {
        due: 'asc',
      },
      limit,
    })

    console.log(dueFlashcardIds)

    const flashcardIds = [
      ...new Set(dueFlashcardIds.map((row) => row.flashcardId)),
    ]
    if (!flashcardIds.length) return []

    const flashcardRows = await db.query.flashcardsTable.findMany({
      where: {
        userId,
        id: {
          in: flashcardIds,
        },
      },
      with: {
        phrasesTable: {
          with: {
            phrasesToSegmentsTable: {
              with: {
                phrases: true,
              },
            },
          },
        },
        tagsTable: true,
        flashcardDirectionsTable: true,
      },
    })

    const earliestDueByFlashcard = new Map<number, Date>()
    for (const row of dueFlashcardIds) {
      const current = earliestDueByFlashcard.get(row.flashcardId)
      if (!current || row.due < current) {
        earliestDueByFlashcard.set(row.flashcardId, new Date(row.due))
      }
    }

    const sortedFlashcards = flashcardRows.sort((a, b) => {
      const aDue = earliestDueByFlashcard.get(a.id) ?? new Date(0)
      const bDue = earliestDueByFlashcard.get(b.id) ?? new Date(0)
      return aDue.getTime() - bDue.getTime()
    })

    return FlashcardsService.mapDbToDtoFlashcard(sortedFlashcards)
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
