import { getPaginationQueryValues } from '@/server/api/utils'
import db from '@/server/db/connection'
import { flashcards, flashcardsToTags } from '@/server/db/schema'
import { and, eq } from 'drizzle-orm/sqlite-core/expressions'
import type {
  FlashcardGetResult,
  FlashcardPostInput,
  FlashcardPutInput,
  FlashcardsQuery,
} from './flashcards.schema'
import { isDefined } from '@/server/db/utils'

type FlashcardRow = Awaited<
  ReturnType<typeof db.query.flashcards.findMany>
>[number]
type PhraseRow = NonNullable<
  Awaited<ReturnType<typeof db.query.phrases.findFirst>>
>
type FlashcardHydratedRow = FlashcardRow & {
  phrases: PhraseRow | null
}
type _FlashcardGet = Promise<FlashcardGetResult | undefined>

export abstract class FlashcardsService {
  private static hasPhrase(
    row: FlashcardHydratedRow,
  ): row is FlashcardRow & { phrases: PhraseRow } {
    return row.phrases !== null
  }

  private static async mapRows(
    flashcardRows: FlashcardHydratedRow[],
  ): Promise<FlashcardGetResult[]> {
    if (!flashcardRows.length) return []

    const flashcardIds = flashcardRows.map((flashcard) => flashcard.id)

    const flashcardsToTagsRows = await db.query.flashcardsToTags.findMany({
      where: {
        flashcardId: {
          in: flashcardIds,
        },
      },
    })

    const tagIds = [...new Set(flashcardsToTagsRows.map((row) => row.tagId))]
    const existingTags = tagIds.length
      ? await db.query.tags.findMany({
          where: {
            id: {
              in: tagIds,
            },
          },
        })
      : []

    const tagsById = new Map(existingTags.map((tag) => [tag.id, tag]))
    const tagLinksByFlashcardId = new Map<number, number[]>()
    flashcardsToTagsRows.forEach((row) => {
      const existingTagIds = tagLinksByFlashcardId.get(row.flashcardId) ?? []
      existingTagIds.push(row.tagId)
      tagLinksByFlashcardId.set(row.flashcardId, existingTagIds)
    })

    return flashcardRows.filter(FlashcardsService.hasPhrase).map((row) => {
      const mappedTags = (tagLinksByFlashcardId.get(row.id) ?? [])
        .map((tagId) => tagsById.get(tagId))
        .filter(isDefined)

      return {
        id: row.id,
        phraseId: row.phraseId,
        userId: row.userId,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
        phrase: row.phrases,
        tags: mappedTags,
      }
    })
  }

  private static async attachTags(flashcardId: number, tagIds: number[]) {
    if (!tagIds.length) return

    const uniqueTagIds = [...new Set(tagIds)]
    const existingTags = await db.query.tags.findMany({
      where: {
        id: {
          in: uniqueTagIds,
        },
      },
    })

    if (!existingTags.length) return

    await db
      .insert(flashcardsToTags)
      .values(
        existingTags.map((tag) => ({
          flashcardId,
          tagId: tag.id,
        })),
      )
      .onConflictDoNothing()
  }

  static async all(
    query: FlashcardsQuery,
    userId: string,
  ): Promise<FlashcardGetResult[]> {
    const { phraseId, tagId } = query

    let flashcardIdsByTag: number[] | undefined = undefined
    if (tagId !== undefined) {
      const tagLinks = await db.query.flashcardsToTags.findMany({
        where: {
          tagId,
        },
      })
      flashcardIdsByTag = [...new Set(tagLinks.map((link) => link.flashcardId))]
      if (!flashcardIdsByTag.length) return []
    }

    const flashcardRows = await db.query.flashcards.findMany({
      where: {
        userId,
        phraseId,
        id:
          flashcardIdsByTag !== undefined
            ? {
                in: flashcardIdsByTag,
              }
            : undefined,
      },
      with: {
        phrases: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
      ...getPaginationQueryValues(query),
    })

    return FlashcardsService.mapRows(flashcardRows)
  }

  static async get(id: number, userId: string): _FlashcardGet {
    const flashcardRow = await db.query.flashcards.findFirst({
      where: {
        id,
        userId,
      },
      with: {
        phrases: true,
      },
    })

    if (!flashcardRow) return undefined

    const mapped = await FlashcardsService.mapRows([flashcardRow])
    return mapped[0]
  }

  static async create(
    payload: FlashcardPostInput,
    authenticatedUserId: string,
  ): _FlashcardGet {
    const userId = payload.userId ?? authenticatedUserId
    if (userId !== authenticatedUserId) {
      throw new Error('FORBIDDEN')
    }

    const phrase = await db.query.phrases.findFirst({
      where: {
        id: payload.phraseId,
      },
    })
    if (!phrase) return undefined

    const now = new Date()
    await db
      .insert(flashcards)
      .values({
        phraseId: payload.phraseId,
        userId,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoNothing()

    const flashcard = await db.query.flashcards.findFirst({
      where: {
        phraseId: payload.phraseId,
        userId,
      },
    })
    if (!flashcard) return undefined

    await FlashcardsService.attachTags(flashcard.id, payload.tagIds ?? [])
    return FlashcardsService.get(flashcard.id, userId)
  }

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
    await FlashcardsService.attachTags(id, payload.tagIds)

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
  }
}
