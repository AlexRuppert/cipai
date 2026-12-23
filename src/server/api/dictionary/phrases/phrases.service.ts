import {
  normalizePinyin,
  removePinyinToneMarks,
  toSearchPinyin,
  hasToneMarks,
} from '@/lib/dictionary/pinyin'
import db from '@/server/db/connection'
import { fork, sort, unique } from 'radashi'
import { PhraseDto, PhraseToSegmentsDto } from './phrases.schema'

import { containsHanzi, getKey } from '@/lib/dictionary/dictionary'
import {
  ORIGINAL_SOURCE,
  phrasesTable,
  phrasesToSegmentsTable,
  type SegmentsType,
} from '@/server/db/schema'
import { unfoldJunction } from '@/server/db/junction'
import { and, eq, inArray, sql } from 'drizzle-orm'
import { EmptyFilter } from 'drizzle-orm/relations'
import { doInChunks, normalizeQueryStringArray } from '../../collection'
import { PhraseMaintenance } from './phraseMaintenance'
import type { FlashcardDto } from '../../flashcards/flashcards.schema'
import { stripToSchema } from '../../response'

/** Loads a phrase together with its parts, as `mapDbToDtoPhrase` expects. */
export const withSegments = {
  phrasesToSegmentsTable: { with: { phrases: true } },
} as const

const MAX_RESULTS = 50

/** As typed, apart from case and the invisible spaces of the source dictionary. */
const comparable = (text: string) =>
  text.normalize('NFC').replaceAll('\u200b', '').toLowerCase()

interface RerankCandidate {
  key: string
  charText: string
  pinyinText: string
  definitions: string[] | null
}

function literalFtsQuery(input: string) {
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
        if (update) {
          tx.insert(phrasesTable)
            .values(phraseItems)
            .onConflictDoUpdate({
              target: phrasesTable.key,
              set: {
                definitions: sql`excluded.definitions`,
              },
              setWhere: and(
                eq(phrasesTable.source, ORIGINAL_SOURCE),
                eq(phrasesTable.isCorrected, false),
                sql`length(excluded.definitions) > 3`,
              ),
            })
            .run()
        } else {
          tx.insert(phrasesTable)
            .values(phraseItems)
            .onConflictDoNothing()
            .run()
        }

        // Only what was asked for: a segment is not added in its own right.
        PhraseMaintenance.restorePhrases(
          inArray(phrasesTable.key, requestedKeys),
          tx,
        )

        if (phraseToSegmentLinks.length > 0) {
          tx.insert(phrasesToSegmentsTable)
            .values(
              phraseToSegmentLinks.map((link) => ({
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

  static _rerankPhrases<T extends RerankCandidate>(
    phraseList: T[],
    query: string,
  ) {
    function penalizeDefinitions(a: T) {
      if (a.definitions?.[0].startsWith('variant')) return 1
      return 0
    }
    const { pinyin, hasTones } = toSearchPinyin(query)
    let [primaryMatches, rest] = fork(
      phraseList,
      (p) =>
        p.charText == query ||
        p.pinyinText == (hasTones ? pinyin : query) ||
        (p.definitions ?? []).some((d) => d == query),
    )
    const queryNoTones = removePinyinToneMarks(query)
    let [secondaryMatches, tertiaryMatches] = fork(
      rest,
      (p) => removePinyinToneMarks(p.pinyinText) == queryNoTones,
    )

    primaryMatches = sort(primaryMatches, penalizeDefinitions)

    return primaryMatches.concat(secondaryMatches, tertiaryMatches)
  }
  /** All matches of the text, which are not ranked by how well they fit it. */
  private static async findMatches(
    query: string,
    userId: string,
    scope: 'dictionary' | 'library',
  ) {
    query = query.trim()
    if (query.length === 0) return []
    const { pinyin, hasTones } = toSearchPinyin(query)
    const isHanzi = containsHanzi(query)

    // narrow match/rank pass first: avoids hydrating segments+flashcards for the 500 candidate rows
    const candidates = await db.query.phrasesTable.findMany({
      where: {
        ...(scope === 'library'
          ? { flashcardsTable: { userId } }
          : { isRetired: false }),
        OR: [
          {
            charText: isHanzi ? { like: `%${query}%` } : EmptyFilter,
          },
          {
            pinyinText:
              !isHanzi && hasTones && pinyin
                ? { like: `%${pinyin}%` }
                : EmptyFilter,
          },
          {
            // an empty pattern would match every phrase
            pinyinTextNoTones:
              !isHanzi && !hasTones && pinyin
                ? { like: `%${pinyin}%` }
                : EmptyFilter,
          },
          {
            // a subquery, because common words match tens of thousands of rows
            RAW: !isHanzi
              ? (table) =>
                  sql`${table.id} IN (SELECT rowid FROM phrases_definitions_fts WHERE phrases_definitions_fts MATCH ${literalFtsQuery(query)})`
              : EmptyFilter,
          },
        ],
      },
      columns: {
        id: true,
        key: true,
        charText: true,
        pinyinText: true,
        definitions: true,
      },
      orderBy: {
        rank: 'asc',
        hsk: 'asc',
      },
      limit: scope === 'library' ? undefined : 500,
    })

    // The definition index ignores tone marks, so typed ones are checked here.
    const terms = comparable(query).split(/\s+/)
    return hasToneMarks(query)
      ? candidates.filter(({ pinyinText, definitions }) => {
          const text = comparable((definitions ?? []).join(' '))
          return (
            (pinyin !== '' && pinyinText.includes(pinyin)) ||
            terms.every((term) => text.includes(term))
          )
        })
      : candidates
  }

  /** The phrases in the user's library that match, also retired ones. */
  static async searchLibrary(query: string, userId: string): Promise<number[]> {
    const matching = await PhrasesService.findMatches(query, userId, 'library')
    return matching.map(({ id }) => id)
  }

  /** Searches the dictionary, which hides retired phrases. */
  static async searchPhrases(
    query: string,
    userId: string,
  ): Promise<PhraseDto.Output.Get[]> {
    const matching = await PhrasesService.findMatches(
      query,
      userId,
      'dictionary',
    )
    const rankedKeys = PhrasesService._rerankPhrases(matching, query.trim())
      .slice(0, MAX_RESULTS)
      .map((c) => c.key)
    if (rankedKeys.length === 0) return []

    // hydrate only the final page of results with segments/flashcards
    const hydrated = await db.query.phrasesTable.findMany({
      where: { key: { in: rankedKeys } },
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
    const byKey = new Map(hydrated.map((phrase) => [phrase.key, phrase]))
    return rankedKeys
      .map((key) => byKey.get(key))
      .filter((phrase) => !!phrase)
      .map((phrase) => PhrasesService.mapDbToDtoPhrase(phrase))
  }
  static async clearPhrases() {
    await db.delete(phrasesToSegmentsTable).execute()
    await db.delete(phrasesTable).execute()
  }
}
