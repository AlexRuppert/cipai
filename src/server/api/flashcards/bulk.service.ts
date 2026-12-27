import { isExcluded } from '@/lib/flashcard/directions'
import db from '@/server/db/connection'
import {
  flashcardsTable,
  flashcardsToTagsTable,
  phrasesTable,
} from '@/server/db/schema'
import { addDays } from 'date-fns'
import { and, eq, inArray } from 'drizzle-orm'
import { listed } from '@/server/db/listed'
import { mapProp } from '../collection'
import { TagsService } from '../tags/tags.service'
import { WordListsService } from '../word-lists/word-lists.service'
import type { FlashcardDto, SelectionDto } from './flashcards.schema'
import { FlashcardsService } from './flashcards.service'

const EXAMPLES = 5

/** How many of the words have each of these ids. */
function count(idsOfWords: number[][]) {
  const words = new Map<number, number>()
  for (const ids of idsOfWords)
    for (const id of new Set(ids)) words.set(id, (words.get(id) ?? 0) + 1)
  return [...words].map(([id, words]) => ({ id, words }))
}

/** What the user does with many selected words at once. Ids of other users are ignored. */
export abstract class BulkService {
  /** All words that fit, not only those that are loaded. */
  static async ids(
    { dueInDays, ...query }: FlashcardDto.Input.IdsQuery,
    userId: string,
  ): Promise<number[]> {
    const found = await FlashcardsService.find(userId, query)
    return mapProp(
      dueInDays === undefined
        ? found
        : FlashcardsService.dueBy(
            found,
            addDays(new Date(), dueInDays),
            query.skill,
          ),
      'id',
    )
  }

  /** In the order of the ids. */
  private static words(ids: number[], userId: string) {
    const rows = db
      .select({
        id: flashcardsTable.id,
        note: flashcardsTable.note,
        charText: phrasesTable.charText,
        pinyinText: phrasesTable.pinyinText,
      })
      .from(flashcardsTable)
      .innerJoin(phrasesTable, eq(flashcardsTable.phraseId, phrasesTable.id))
      .where(
        and(
          eq(flashcardsTable.userId, userId),
          inArray(flashcardsTable.id, listed(ids)),
        ),
      )
      .all()
    const byId = new Map(rows.map((row) => [row.id, row]))
    return [...new Set(ids)].flatMap((id) => byId.get(id) ?? [])
  }

  static async summary(ids: number[], userId: string): Promise<SelectionDto> {
    const cards = await FlashcardsService.find(userId, { ids })
    const words = BulkService.words(ids, userId)
    const listsOf = WordListsService.createNamedLookup(userId, words)
    return {
      total: cards.length,
      withProgress: cards.filter(({ directions }) =>
        directions.some(({ reps }) => reps > 0),
      ).length,
      withNote: words.filter(({ note }) => note).length,
      excluded: cards.filter(({ directions }) => isExcluded(directions)).length,
      examples: mapProp(words.slice(0, EXAMPLES), 'charText'),
      tags: count(mapProp(cards, 'tagIds')),
      lists: count(words.map((word) => mapProp(listsOf(word), 'id'))),
    }
  }

  /**
   * Adds a tag to the words or removes it. Returns the ids of those that changed, which
   * undo needs. Undefined if the user has no such tag.
   */
  static setTag(
    { ids, tagId, isOn }: FlashcardDto.Input.TagOfMany,
    userId: string,
  ): number[] | undefined {
    if (!TagsService.isOwn(tagId, userId)) return undefined
    const own = mapProp(BulkService.words(ids, userId), 'id')
    if (isOn) return TagsService.link(tagId, own)
    return mapProp(
      db
        .delete(flashcardsToTagsTable)
        .where(
          and(
            eq(flashcardsToTagsTable.tagId, tagId),
            inArray(flashcardsToTagsTable.flashcardId, listed(own)),
          ),
        )
        .returning({ id: flashcardsToTagsTable.flashcardId })
        .all(),
      'id',
    )
  }

  /** The same for a word list or section. */
  static setList(
    { ids, listId, isOn }: FlashcardDto.Input.ListOfMany,
    userId: string,
  ) {
    const words = BulkService.words(ids, userId)
    return WordListsService.setEntries(listId, words, isOn, userId)
  }
}
