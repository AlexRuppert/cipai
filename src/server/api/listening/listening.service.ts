import { CONTRASTS, counterpartFinder } from '@/lib/listening/contrasts'
import { tokenizePinyin } from '@/lib/dictionary/pinyin'
import { heardTones } from '@/lib/tones/tones'
import db from '@/server/db/connection'
import { flashcardsTable, phrasesTable } from '@/server/db/schema'
import { and, eq, isNotNull, lte, or, sql } from 'drizzle-orm'
import { TonesService } from '../tones/tones.service'
import type { ListeningDto } from './listening.schema'

/** Later words are too rare to be worth hearing. */
const MAX_RANK = 10_000
const PAIRS_PER_CONTRAST = 20
/** More are read, because some are left out. */
const READ_PER_CONTRAST = 50

export abstract class ListeningService {
  /** Real words, as a voice says them best: for each contrast those of the library first, then the most frequent. */
  static pairs(userId: string): ListeningDto.Pair[] {
    const words = db
      .select({
        id: phrasesTable.id,
        charText: phrasesTable.charText,
        pinyinText: phrasesTable.pinyinText,
        rank: phrasesTable.rank,
        ownId: flashcardsTable.id,
      })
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
          or(lte(phrasesTable.rank, MAX_RANK), isNotNull(flashcardsTable.id)),
          sql`length(${phrasesTable.charText}) <= 2`,
          eq(phrasesTable.isRetired, false),
        ),
      )
      .orderBy(phrasesTable.rank, phrasesTable.id)
      .all()
      // null if speakers say it in different ways
      .filter(heardTones)
    const byPinyin = Map.groupBy(words, ({ pinyinText }) =>
      pinyinText.replaceAll(' ', '').toLowerCase(),
    )
    const sounds = [...byPinyin].map(
      ([pinyin, words]) => [tokenizePinyin(pinyin), words] as const,
    )
    const placeOf = (pair: typeof words) =>
      Math.max(...pair.map(({ rank }) => rank)) -
      // before all others
      pair.filter(({ ownId }) => ownId !== null).length * 1e6

    const found = CONTRASTS.map((contrast) => {
      const counterparts = counterpartFinder(contrast)
      const pairs = sounds
        .flatMap(([syllables, first]) =>
          counterparts(syllables).flatMap((other) =>
            // one word for each sound is enough, but it may not be fair to ask
            (byPinyin.get(other) ?? [])
              .slice(0, 2)
              .flatMap((second) =>
                first.slice(0, 2).map((word) => [word, second]),
              ),
          ),
        )
        .toSorted((a, b) => placeOf(a) - placeOf(b))
        .slice(0, READ_PER_CONTRAST)
      return { contrast: contrast.id, pairs }
    })
    const candidates = found.flatMap(({ pairs }) => pairs.flat())
    const details = TonesService.load(
      candidates,
      new Set(candidates.flatMap(({ id, ownId }) => (ownId ? id : []))),
    )
    return found.flatMap(({ contrast, pairs }) => {
      const used = new Set<string>()
      return pairs
        .flatMap(([a, b]): ListeningDto.Pair[] => {
          const first = details.get(a!.id)
          const second = details.get(b!.id)
          if (!first || !second || used.has(first.pinyinText)) return []
          used.add(first.pinyinText)
          return [{ contrast, words: [first, second] }]
        })
        .slice(0, PAIRS_PER_CONTRAST)
    })
  }
}
