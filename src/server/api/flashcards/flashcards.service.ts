import db from '@/server/db/connection'
import { flashcards, flashcardsToTags } from '@/server/db/schema'
import { unique } from 'radashi'
import type { PhraseSelect } from '../dictionary/phrases/phrases.schema'
import { PhrasesService } from '../dictionary/phrases/phrases.service'
import type { TagSelect } from '../tags/tags.schema'
import type {
  FlashcardGetResult,
  FlashcardPostInput,
  FlashcardSelect,
  FlashcardsQuery,
} from './flashcards.schema'

type _FlashcardGet = Promise<FlashcardGetResult | undefined>

export abstract class FlashcardsService {
  private static hasPhrase(
    row: FlashcardSelect & { phrases: PhraseSelect | null } & {
      tags: TagSelect[]
    },
  ): row is FlashcardSelect & { phrases: PhraseSelect } & {
    tags: TagSelect[]
  } {
    return row.phrases !== null && Array.isArray(row.tags)
  }

  private static async mapRows(
    flashcardRows: (FlashcardSelect & { phrases: PhraseSelect } & {
      tags: TagSelect[]
    })[],
  ): Promise<FlashcardGetResult[]> {
    if (!flashcardRows.length) return []

    return flashcardRows.map((row) => {
      return {
        id: row.id,
        phraseId: row.phraseId,

        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
        phrase: PhrasesService.mapPhrase(row.phrases),
        tags: row.tags,
      }
    })
  }

  private static async attachTags(
    flashcardId: number,
    tagNames: string[] = [],
  ) {
    if (!tagNames.length) return

    const existingTags = await db.query.tags.findMany({
      where: {
        name: {
          in: unique(tagNames),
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
    const { phraseQuery, tagNames } = query

    let hasPhraseQuery =
      phraseQuery !== undefined && phraseQuery.trim().length > 0
    let hasTagQuery = tagNames !== undefined && tagNames.length > 0
    //TODO
    let phraseIds: PhraseSelect['id'][] = []
    if (hasPhraseQuery) {
      let phrases = await PhrasesService.searchPhrases(phraseQuery!)
      phraseIds = phrases.map((phrase) => phrase.id)
    }

    const flashcardRows = await db.query.flashcards.findMany({
      where: {
        userId,
        phraseId: hasPhraseQuery ? { in: phraseIds } : undefined,
      },
      with: {
        phrases: true,
        tags: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    })

    return FlashcardsService.mapRows(
      flashcardRows.filter(FlashcardsService.hasPhrase),
    )
  }

  static async get(id: number, userId: string): _FlashcardGet {
    const flashcardRow = await db.query.flashcards.findFirst({
      where: {
        id,
        userId,
      },
      with: {
        phrases: true,
        tags: true,
      },
    })
    console.log('flashcardRow', flashcardRow)
    if (!flashcardRow) return undefined

    const mapped = await FlashcardsService.mapRows(
      [flashcardRow].filter(FlashcardsService.hasPhrase),
    )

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
    })

    if (!flashcard) return undefined

    await FlashcardsService.attachTags(flashcard.id, payload.tagNames)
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
