import { mainFirst } from '@/lib/dictionary/meanings'
import { isHanzi, tokenizePinyin } from '@/lib/dictionary/pinyin'
import { isUseful } from '@/lib/suggestions/suggest'
import { soundOf } from '@/lib/tones/training'
import { shuffle } from '@/lib/training/certainty'
import db from '@/server/db/connection'
import {
  charactersTable,
  flashcardsTable,
  phrasesTable,
} from '@/server/db/schema'
import { isFromDictionary } from '@/server/db/from-dictionary'
import { and, eq, inArray, lt, lte, sql } from 'drizzle-orm'
import { mapProp } from '../collection'
import type { TonesDto } from './tones.schema'

/** For each tone or pair of tones. */
const WORDS_PER_SOUND = 15
/** More are read, because some are left out. */
const READ_PER_SOUND = 40
/** Later words are too rare to be worth hearing. */
const MAX_RANK = 8000
const SHOWN_DEFINITIONS = 3
const NO_RANK = 999_999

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

  /** Words that differ from these only in their tones, and characters for each of their syllables. */
  static alike(ids: number[], userId: string): TonesDto.Alike {
    const asked = db
      .select({
        plain: phrasesTable.pinyinTextNoTones,
        pinyinText: phrasesTable.pinyinText,
      })
      .from(phrasesTable)
      .where(inArray(phrasesTable.id, ids))
      .all()
    const same = db
      .select({ ...columns, ownId: flashcardsTable.id })
      .from(phrasesTable)
      .leftJoin(
        flashcardsTable,
        and(
          eq(flashcardsTable.phraseId, phrasesTable.id),
          eq(flashcardsTable.userId, userId),
        ),
      )
      .where(
        and(
          inArray(phrasesTable.pinyinTextNoTones, mapProp(asked, 'plain')),
          isShort,
          eq(phrasesTable.isRetired, false),
        ),
      )
      .orderBy(phrasesTable.rank, phrasesTable.id)
      .all()
    const candidates = same.filter(
      (word) => soundOf(word) && !ids.includes(word.id),
    )
    const ownIds = new Set(
      candidates.flatMap(({ id, ownId }) => (ownId === null ? [] : id)),
    )
    const details = TonesService.load(candidates, ownIds)
    return {
      words: candidates.flatMap(({ id }) => details.get(id) ?? []),
      written: [...new Set(mapProp(same, 'pinyinText'))],
      chars: TonesService.speakable(mapProp(asked, 'pinyinText')),
    }
  }

  /** The most common character with one reading only, for each syllable in each tone. */
  private static speakable(pinyinTexts: string[]) {
    const syllables = pinyinTexts
      .flatMap(tokenizePinyin)
      .map((syllable) => syllable.replace(/\d$/, ''))
    const pinyin = [...new Set(syllables)].flatMap((syllable) =>
      [1, 2, 3, 4].map((tone) => `${syllable}${tone}`),
    )
    const found = db
      .select({ char: charactersTable.char, pinyin: charactersTable.pinyin })
      .from(charactersTable)
      .where(
        and(
          inArray(charactersTable.pinyin, pinyin),
          // voices may not know the others
          lt(charactersTable.rank, NO_RANK),
        ),
      )
      .orderBy(charactersTable.rank, charactersTable.id)
      .all()
    const readings = Map.groupBy(
      db
        .selectDistinct({
          char: charactersTable.char,
          pinyin: charactersTable.pinyin,
        })
        .from(charactersTable)
        .where(inArray(charactersTable.char, mapProp(found, 'char')))
        .all(),
      ({ char }) => char,
    )
    const fitting = found.filter(
      ({ char }) =>
        isHanzi(char) &&
        readings.get(char)?.length === 1 &&
        // their tones change before others
        !'一不'.includes(char),
    )
    return pinyin.flatMap((p) => fitting.find((c) => c.pinyin === p) ?? [])
  }

  /** The words by their id, without those that cannot be asked fairly by sound. */
  static load(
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
        explanation: phrasesTable.explanation,
      })
      .from(phrasesTable)
      .where(
        and(
          inArray(phrasesTable.id, mapProp(words, 'id')),
          // the tones of AI entries may be wrong
          isFromDictionary,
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
        .map(({ rank: _rank, explanation, ...word }) => [
          word.id,
          {
            ...word,
            definitions: mainFirst({ ...word, explanation }).slice(
              0,
              SHOWN_DEFINITIONS,
            ),
            isOwn: ownIds.has(word.id),
          },
        ]),
    )
  }
}
