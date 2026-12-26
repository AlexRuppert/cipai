import {
  normalizePinyin,
  removePinyinToneMarks,
  toSearchPinyin,
  hasToneMarks,
} from '@/lib/dictionary/pinyin'
import db from '@/server/db/connection'
import { unique } from 'radashi'
import { PhraseDto, PhraseToSegmentsDto } from './phrases.schema'

import { containsHanzi, getKey } from '@/lib/dictionary/dictionary'
import { rankMatches, singularOf, type SearchCandidate } from './search-ranking'
import {
  flashcardsTable,
  ORIGINAL_SOURCE,
  phrasesTable,
  phrasesToSegmentsTable,
  type SegmentsType,
} from '@/server/db/schema'
import { contains } from '@/server/db/contains'
import { unfoldJunction } from '@/server/db/junction'
import { and, eq, inArray, sql, type SQL } from 'drizzle-orm'
import { doInChunks, normalizeQueryStringArray } from '../../collection'
import { PhraseMaintenance } from './phraseMaintenance'
import type { FlashcardDto } from '../../flashcards/flashcards.schema'
import { stripToSchema } from '../../response'

/** Loads a phrase together with its parts, as `mapDbToDtoPhrase` expects. */
export const withSegments = {
  phrasesToSegmentsTable: { with: { phrases: true } },
} as const

const MAX_RESULTS = 50
/** Of each kind of match, the most frequent words; the best of them are the results. */
const MAX_CANDIDATES = 500

const candidateColumns = {
  id: phrasesTable.id,
  charText: phrasesTable.charText,
  pinyinText: phrasesTable.pinyinText,
  pinyinTextNoTones: phrasesTable.pinyinTextNoTones,
  rank: phrasesTable.rank,
  definitions: phrasesTable.definitions,
}
type Candidate = SearchCandidate & { id: number }

/** As typed, apart from case and the invisible spaces of the source dictionary. */
const comparable = (text: string) =>
  text.normalize('NFC').replaceAll('\u200b', '').toLowerCase()

/** All words that were typed, or their singular. */
function literalFtsQuery(input: string) {
  const all = [input, singularOf(input) ?? '']
    .map(allTerms)
    .filter(Boolean)
    .map((terms) => `(${terms})`)
  return all.join(' OR ')
}

function allTerms(input: string) {
  return input
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((term) => `"${term.replaceAll('"', '""')}"`)
    .join(' AND ')
}

export abstract class PhrasesService {
  static getKey(charText: string, pinyinText: string) {
    return getKey(charText, pinyinText)
  }
  static async addPhrases(phraseList: PhraseDto.Input.Post[], update = false) {
    function mapExample(phrase: PhraseDto.Input.Post) {
      const examplePinyinText = phrase.example?.charText
        ? normalizePinyin(phrase.example?.pinyinText)
        : ''
      return {
        examplePinyinText: examplePinyinText,
        exampleCharText: phrase.example?.charText ?? '',
        exampleTranslation: phrase.example?.translation ?? '',
      }
    }
    const result = await doInChunks(phraseList, 100, 1, async (chunk) => {
      function mapSinglePhrase(
        phrase: PhraseDto.Input.Post,
      ): PhraseDto.Row.Create {
        const pinyinText = normalizePinyin(phrase.pinyinText)
        const phraseKey = PhrasesService.getKey(
          phrase.charText,
          phrase.pinyinText,
        )
        return {
          ...phrase,
          pinyinText,
          key: phraseKey,
          pinyinTextNoTones: removePinyinToneMarks(pinyinText) ?? '',
          type: phrase.segments?.length ? 'phrase' : 'word',
          ...mapExample(phrase),
          // never from the client, whose extra fields may get this far
          isRetired: false,
          isCorrected: false,
          explanation: null,
          exampleExplanation: null,
        }
      }
      let phraseItems: PhraseDto.Row.Create[] = []
      const phraseToSegmentLinks: {
        phraseKey: string
        segmentKey: string
        order: number
        pos: SegmentsType
      }[] = []
      const requestedKeys: string[] = []
      chunk.forEach((phrase) => {
        const mappedPhrase = mapSinglePhrase(phrase)
        phraseItems.push(mappedPhrase)
        requestedKeys.push(mappedPhrase.key)

        phrase.segments
          ?.filter((segment) => segment.charText !== phrase.charText)
          .forEach((segment, index) => {
            const mappedSegment = mapSinglePhrase(segment)
            phraseItems.push(mappedSegment)

            phraseToSegmentLinks.push({
              phraseKey: mappedPhrase.key,
              segmentKey: mappedSegment.key,
              order: index,
              pos: segment.pos ?? 'unknown',
            })
          })
      })
      if (phraseItems.length === 0) return []
      const keys = phraseItems.map((item) => item.key)
      phraseItems = phraseItems.map((item) =>
        stripToSchema(PhraseDto.row.create, item),
      )
      db.transaction((tx) => {
        let links = phraseToSegmentLinks
        if (update) {
          tx.insert(phrasesTable)
            .values(phraseItems)
            .onConflictDoUpdate({
              target: phrasesTable.key,
              set: {
                definitions: sql`CASE WHEN ${phrasesTable.isCorrected} = 0 AND length(excluded.definitions) > 3 THEN excluded.definitions ELSE ${phrasesTable.definitions} END`,
                rank: sql`excluded.rank`,
              },
              setWhere: eq(phrasesTable.source, ORIGINAL_SOURCE),
            })
            .run()
        } else {
          const added = tx
            .insert(phrasesTable)
            .values(phraseItems)
            .onConflictDoNothing()
            .returning({ key: phrasesTable.key })
            .all()
          const addedKeys = new Set(added.map(({ key }) => key))
          // an entry that existed before keeps its own segments
          links = links.filter(({ phraseKey }) => addedKeys.has(phraseKey))
        }

        // Only what was asked for: a segment is not added in its own right.
        PhraseMaintenance.restorePhrases(
          inArray(phrasesTable.key, requestedKeys),
          tx,
        )

        if (links.length > 0) {
          tx.insert(phrasesToSegmentsTable)
            .values(
              links.map((link) => ({
                phraseId: sql`(select ${phrasesTable.id} from ${phrasesTable} where ${phrasesTable.key} = ${link.phraseKey})`,
                segmentId: sql`(select ${phrasesTable.id} from ${phrasesTable} where ${phrasesTable.key} = ${link.segmentKey})`,
                order: link.order,
                pos: link.pos,
              })),
            )
            .onConflictDoNothing()
            .run()
        }
      })

      const ids = db.query.phrasesTable.findMany({
        where: {
          key: { in: keys },
        },
        columns: {
          id: true,
          key: true,
        },
      })
      return ids
    })
    return unique(result.flat(), (el) => el.id)
  }

  private static mapDbToDtoExample(
    phrase: PhraseDto.Row.Select,
  ): PhraseDto.Output.GetNoSegments {
    if (
      !phrase.exampleCharText &&
      !phrase.examplePinyinText &&
      !phrase.exampleTranslation
    ) {
      return phrase
    }
    return {
      ...phrase,
      example: {
        charText: phrase.exampleCharText ?? '',
        pinyinText: phrase.examplePinyinText ?? '',
        translation: phrase.exampleTranslation ?? '',
      },
    }
  }
  static mapDbToDtoPhrase(
    phrase: PhraseDto.Row.Select & {
      phrasesToSegmentsTable?: (PhraseToSegmentsDto.Row.Create & {
        phrases: PhraseDto.Row.Select | null
      })[]
      flashcardsTable?: Partial<FlashcardDto.Row.Create>[]
    },
  ): PhraseDto.Output.Get {
    // absent unless the query loaded the current user's flashcards
    const libraryStatus = phrase.flashcardsTable
      ? { hasFlashcards: phrase.flashcardsTable.length > 0 }
      : {}
    if (phrase.phrasesToSegmentsTable) {
      const result = unfoldJunction(
        phrase,
        'phrasesToSegmentsTable',
        'phrases',
        'segments',
        ['phraseId', 'segmentId'],
        PhrasesService.mapDbToDtoExample,
      )
      const segments =
        result.segments?.map((segment) => ({
          ...segment,
          pos: segment.pos ?? 'unknown',
        })) ?? []
      return {
        ...PhrasesService.mapDbToDtoExample(result),
        ...libraryStatus,
        segments: segments.sort((a, b) => a.order - b.order),
      }
    }
    return {
      ...PhrasesService.mapDbToDtoExample(phrase),
      ...libraryStatus,
      segments: [],
    }
  }
  static async getPhrases(
    queryItems: string[],
  ): Promise<PhraseDto.Output.Get[]> {
    queryItems = normalizeQueryStringArray(queryItems)
    if (queryItems.length === 0) return []

    const result = (
      await db.query.phrasesTable.findMany({
        where: {
          key: { in: queryItems.map((item) => item) },
        },
        with: withSegments,
      })
    ).map((phrase) => PhrasesService.mapDbToDtoPhrase(phrase))

    return result
  }

  static async getPhraseIdsFromKeys(
    keys: string[],
  ): Promise<{ id: number; key: string }[]> {
    if (keys.length === 0) return []

    return await db.query.phrasesTable.findMany({
      where: {
        key: {
          in: keys,
        },
      },
      columns: { id: true, key: true },
    })
  }

  /**
   * Two conditions that together find what was typed: in the characters or the pinyin, and
   * in the definitions. Apart from each other each can use its own index.
   */
  private static matchConditions(query: string) {
    if (containsHanzi(query)) {
      return { inText: contains(phrasesTable.charText, query) }
    }
    const { pinyin, hasTones } = toSearchPinyin(query)
    const column = hasTones
      ? phrasesTable.pinyinText
      : phrasesTable.pinyinTextNoTones
    return {
      // an empty pattern would match every phrase
      inText: pinyin ? contains(column, pinyin) : undefined,
      inDefinitions: sql`${phrasesTable.id} IN (SELECT rowid FROM phrases_definitions_fts WHERE phrases_definitions_fts MATCH ${literalFtsQuery(query)})`,
    }
  }

  /** All matches in the given part of the phrases, most frequent words first. */
  private static findMatches(
    query: string,
    scope: SQL | undefined,
    limit = -1,
  ): Candidate[] {
    query = query.replaceAll('\0', '').trim() // the index fails at a NUL
    if (query.length === 0) return []
    const { inText, inDefinitions } = PhrasesService.matchConditions(query)
    // reads only what the index on the rank contains, so common syllables stop early
    const find = (condition: SQL) =>
      db
        .select({ id: phrasesTable.id })
        .from(phrasesTable)
        .where(and(scope, condition))
        .orderBy(phrasesTable.rank)
        .limit(limit)
    const load = (condition: SQL) =>
      db
        .select(candidateColumns)
        .from(phrasesTable)
        .where(inArray(phrasesTable.id, find(condition)))
        .all()

    const byText = inText ? load(inText) : []
    let byDefinition = inDefinitions ? load(inDefinitions) : []
    if (hasToneMarks(query)) {
      // the definition index ignores tone marks, so typed ones are checked here
      const terms = comparable(query).split(/\s+/)
      byDefinition = byDefinition.filter(({ definitions }) => {
        const text = comparable((definitions ?? []).join(' '))
        return terms.every((term) => text.includes(term))
      })
    }
    return unique([...byText, ...byDefinition], ({ id }) => id)
  }

  /** Words written or pronounced exactly like the query, however rare they are. */
  private static findExact(query: string): Candidate[] {
    query = query.trim()
    const { pinyin, hasTones } = toSearchPinyin(query)
    const isSame = containsHanzi(query)
      ? eq(phrasesTable.charText, query)
      : hasTones
        ? eq(phrasesTable.pinyinText, pinyin)
        : eq(phrasesTable.pinyinTextNoTones, pinyin)
    return db
      .select(candidateColumns)
      .from(phrasesTable)
      .where(and(isSame, eq(phrasesTable.isRetired, false)))
      .all()
  }

  /** The phrases in the user's library that match, also retired ones. */
  static searchLibrary(query: string, userId: string): number[] {
    const inLibrary = inArray(
      phrasesTable.id,
      db
        .select({ id: flashcardsTable.phraseId })
        .from(flashcardsTable)
        .where(eq(flashcardsTable.userId, userId)),
    )
    return PhrasesService.findMatches(query, inLibrary).map(({ id }) => id)
  }

  /** Searches the dictionary, which hides retired phrases. */
  static async searchPhrases(
    query: string,
    userId: string,
  ): Promise<PhraseDto.Output.Get[]> {
    const candidates = PhrasesService.findMatches(
      query,
      eq(phrasesTable.isRetired, false),
      MAX_CANDIDATES,
    )
    if (candidates.length >= MAX_CANDIDATES) {
      candidates.push(...PhrasesService.findExact(query))
    }
    const ids = rankMatches(
      unique(candidates, ({ id }) => id),
      query,
    )
      .slice(0, MAX_RESULTS)
      .map(({ id }) => id)
    if (ids.length === 0) return []

    // only the results that are sent get their segments and flashcards
    const hydrated = await db.query.phrasesTable.findMany({
      where: { id: { in: ids } },
      with: {
        ...withSegments,
        flashcardsTable: {
          where: { userId },
          columns: {
            id: true,
            createdAt: true,
            updatedAt: true,
          },
        },
      },
    })
    const byId = new Map(hydrated.map((phrase) => [phrase.id, phrase]))
    return ids
      .map((id) => byId.get(id))
      .filter((phrase) => !!phrase)
      .map((phrase) => PhrasesService.mapDbToDtoPhrase(phrase))
  }
  static async clearPhrases() {
    await db.delete(phrasesToSegmentsTable).execute()
    await db.delete(phrasesTable).execute()
  }
}
