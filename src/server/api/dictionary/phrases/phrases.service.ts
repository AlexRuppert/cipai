import {
  isNonPinyin,
  normalizePinyin,
  removePinyinToneMarks,
} from '@/lib/dictionary/pinyin'
import db, { rawDb } from '@/server/db/connection'
import { fork, sort, unique } from 'radashi'
import { PhraseDto, PhraseToSegmentsDto } from './phrases.schema'

import { containsHanzi, getKey } from '@/lib/dictionary/dictionary'
import {
  phrasesTable,
  phrasesToSegmentsTable,
  type SegmentsType,
} from '@/server/db/schema'
import { unfoldJunction } from '@/server/db/junction'
import { eq, sql } from 'drizzle-orm'
import { doInChunks, normalizeQueryStringArray } from '../../collection'
import { resolvePhraseConflict } from './phrasesConflict'
import type { FlashcardDto } from '../../flashcards/flashcards.schema'
import { stripToSchema } from '../../response'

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
        }
      }
      let phraseItems: PhraseDto.Row.Create[] = []
      const phraseToSegmentLinks: {
        phraseKey: string
        segmentKey: string
        order: number
        pos: SegmentsType
      }[] = []
      chunk.forEach((phrase) => {
        const mappedPhrase = mapSinglePhrase(phrase)
        phraseItems.push(mappedPhrase)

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
              setWhere: sql`length(excluded.definitions) > 3`,
            })
            .run()
        } else {
          tx.insert(phrasesTable)
            .values(phraseItems)
            .onConflictDoNothing()
            .run()
        }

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
        with: {
          phrasesToSegmentsTable: {
            with: {
              phrases: true,
            },
          },
        },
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

  static async updatePhrase(
    key: string,
    phraseUpdate: PhraseDto.Input.Put,
  ): Promise<PhraseDto.Output.Get | null> {
    const existing = await db.query.phrasesTable.findFirst({
      where: { key },
      with: { phrasesToSegmentsTable: { with: { phrases: true } } },
    })

    if (!existing) return null

    const rowUpdate: PhraseDto.Row.Update = resolvePhraseConflict(
      existing,
      phraseUpdate,
    )
    await db
      .update(phrasesTable)
      .set(rowUpdate)
      .where(eq(phrasesTable.id, existing.id))
    await PhrasesService._updatePhraseSegments(existing, phraseUpdate.segments)

    return (await this.getPhrases([existing.key]))[0] ?? null
  }

  static async _updatePhraseSegments(
    existingPhrase: PhraseDto.Row.Select,
    phraseSegments?: PhraseDto.Input.Put['segments'],
  ) {
    async function getPhrasesByKeys(keys: string[]): Promise<
      {
        id: number
        key: string
      }[]
    > {
      if (keys.length === 0) return []
      return db.query.phrasesTable.findMany({
        where: {
          key: {
            in: keys,
          },
        },
        columns: { id: true, key: true },
      })
    }

    if (Array.isArray(phraseSegments)) {
      const segmentKeys = phraseSegments.map((s) => ({
        key: PhrasesService.getKey(s.charText, s.pinyinText),
        segment: s,
      }))

      let existingPhrases = await getPhrasesByKeys(
        segmentKeys.map((s) => s.key),
      )
      const [existingSegmentKeys, notExistingSegmentKeys] = fork(
        segmentKeys,
        (s) => existingPhrases.some((e) => e.key === s.key),
      )
      for (const { key, segment } of existingSegmentKeys) {
        await PhrasesService.updatePhrase(key, segment)
      }
      await PhrasesService.addPhrases(
        notExistingSegmentKeys.map((s) => s.segment),
      )

      existingPhrases = await getPhrasesByKeys(segmentKeys.map((s) => s.key))
      const persistedPhraseSegments = segmentKeys.map(({ segment, key }) => {
        const persistedSegment = existingPhrases.find((p) => p.key === key)
        if (!persistedSegment) {
          throw new Error(`Segment not found for key: ${key}`)
        }
        return {
          phraseId: existingPhrase.id,
          segmentId: persistedSegment.id,
          order: segment.order,
          pos: segment.pos ?? 'unknown',
        }
      })
      db.transaction((tx) => {
        tx.delete(phrasesToSegmentsTable)
          .where(eq(phrasesToSegmentsTable.phraseId, existingPhrase.id))
          .run()
        if (persistedPhraseSegments.length === 0) return
        tx.insert(phrasesToSegmentsTable)
          .values(persistedPhraseSegments)
          .onConflictDoNothing()
          .run()
      })
    }
  }

  static _rerankPhrases<T extends RerankCandidate>(
    phraseList: T[],
    query: string,
  ) {
    function penalizeDefinitions(a: T) {
      if (a.definitions?.[0].startsWith('variant')) return 1
      return 0
    }
    let [primaryMatches, rest] = fork(
      phraseList,
      (p) =>
        p.charText == query ||
        p.pinyinText == query ||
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
  static async searchPhrases(
    query: string,
    userId: string,
    limit: number = 50,
  ): Promise<PhraseDto.Output.Get[]> {
    query = query.trim()
    if (query.length === 0) return []
    const normalizedPinyin = normalizePinyin(query)
    const buildSearch = {
      isHanzi: containsHanzi(query),
      isPinyin: !isNonPinyin(query) || /[a-züv]+[1-5]/i.test(query),
    }

    const definitionIds = buildSearch.isHanzi
      ? []
      : (
          rawDb
            .query(
              `SELECT rowid AS id
               FROM phrases_definitions_fts
               WHERE phrases_definitions_fts MATCH $query`,
            )
            .all({ $query: literalFtsQuery(query) }) as { id: number }[]
        ).map((row) => row.id)
    // narrow match/rank pass first: avoids hydrating segments+flashcards for the 500 candidate rows
    const candidates = await db.query.phrasesTable.findMany({
      where: {
        OR: [
          {
            charText: buildSearch.isHanzi ? { like: `%${query}%` } : undefined,
          },
          {
            pinyinText:
              !buildSearch.isHanzi && buildSearch.isPinyin
                ? { like: `%${normalizedPinyin}%` }
                : undefined,
          },
          {
            pinyinTextNoTones: !buildSearch.isHanzi
              ? { like: `%${query}%` }
              : undefined,
          },
          { id: !buildSearch.isHanzi ? { in: definitionIds } : undefined },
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
      limit: 500,
    })

    const rankedKeys = PhrasesService._rerankPhrases(candidates, query)
      .slice(0, limit)
      .map((c) => c.key)
    if (rankedKeys.length === 0) return []

    // hydrate only the final page of results with segments/flashcards
    const hydrated = await db.query.phrasesTable.findMany({
      where: { key: { in: rankedKeys } },
      with: {
        phrasesToSegmentsTable: {
          with: {
            phrases: true,
          },
        },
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
