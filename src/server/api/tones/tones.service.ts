import { isUseful } from '@/lib/suggestions/suggest'
import { shuffle, soundOf } from '@/lib/tones/training'
import db from '@/server/db/connection'
import {
  flashcardsTable,
  ORIGINAL_SOURCE,
  phrasesTable,
} from '@/server/db/schema'
import { and, eq, inArray, lte, sql } from 'drizzle-orm'
import { mapProp } from '../collection'
import type { TonesDto } from './tones.schema'

/** For each tone or pair of tones. */
const WORDS_PER_SOUND = 15
/** More are read, because some are left out. */
const READ_PER_SOUND = 40
/** Later words are too rare to be worth hearing. */
const MAX_RANK = 8000
const SHOWN_DEFINITIONS = 3

const columns = {
  id: phrasesTable.id,
  charText: phrasesTable.charText,
  pinyinText: phrasesTable.pinyinText,
}
const isShort = sql`length(${phrasesTable.charText}) <= 2`

export abstract class TonesService {
  /** Words for every sound: those of the library first, then the most frequent ones. */
  static words(userId: string): TonesDto.Word[] {
    const own = db
      .select(columns)
      .from(flashcardsTable)
      .innerJoin(phrasesTable, eq(phrasesTable.id, flashcardsTable.phraseId))
      .where(and(eq(flashcardsTable.userId, userId), isShort))
      .all()
    const frequent = db
      .select(columns)
      .from(phrasesTable)
      .where(
        and(
          lte(phrasesTable.rank, MAX_RANK),
          isShort,
          eq(phrasesTable.isRetired, false),
        ),
      )
      .orderBy(phrasesTable.rank, phrasesTable.id)
      .all()
    const ownIds = new Set(mapProp(own, 'id'))

    // the order inside a sound is the order of preference
    const bySound = Map.groupBy(
      [...shuffle(own), ...frequent.filter(({ id }) => !ownIds.has(id))],
      soundOf,
    )
    bySound.delete(null)
    const candidates = [...bySound.values()].map((words) =>
      words.slice(0, READ_PER_SOUND),
    )
    const details = TonesService.load(candidates.flat(), ownIds)
    return candidates.flatMap((words) =>
      words
        .flatMap(({ id }) => details.get(id) ?? [])
        .slice(0, WORDS_PER_SOUND),
    )
  }

  /** Leaves out what cannot be asked fairly. */
  private static load(
    words: { id: number; charText: string }[],
    ownIds: Set<number>,
  ): Map<number, TonesDto.Word> {
    const readings = Map.groupBy(
      db
        .selectDistinct({
          charText: phrasesTable.charText,
          pinyinText: phrasesTable.pinyinText,
        })
        .from(phrasesTable)
        .where(inArray(phrasesTable.charText, mapProp(words, 'charText')))
        .all(),
      ({ charText }) => charText,
    )
    const rows = db
      .select({
        ...columns,
        rank: phrasesTable.rank,
        definitions: phrasesTable.definitions,
      })
      .from(phrasesTable)
      .where(
        and(
          inArray(phrasesTable.id, mapProp(words, 'id')),
          // the tones of AI entries may be wrong
          eq(phrasesTable.source, ORIGINAL_SOURCE),
        ),
      )
      .all()
    return new Map(
      rows
        .filter(
          ({ id, charText, definitions, rank }) =>
            // the voice sees only characters, so it may choose another reading
            readings.get(charText)?.length === 1 &&
            (ownIds.has(id) || isUseful(definitions, rank)),
        )
        .map(({ rank: _rank, ...word }) => [
          word.id,
          {
            ...word,
            definitions: word.definitions.slice(0, SHOWN_DEFINITIONS),
            isOwn: ownIds.has(word.id),
          },
        ]),
    )
  }
}
