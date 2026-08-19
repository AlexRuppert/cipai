import {
  isPinyin,
  normalizePinyin,
  removePinyinToneMarks,
} from '@/lib/dictionary/pinyin'
import db from '@/server/db/connection'
import { fork, omit, unique } from 'radashi'
import type {
  PhraseInsert,
  PhraseSelect,
  PhrasesGetResult,
  PhrasesGetResultFlat,
  PhrasesPostInput,
  PhrasesPutInput,
  PhrasesToSegmentsInsert,
  PhraseUpdate,
} from './phrases.schema'

import {
  containsHanzi,
  getKey,
  normalizeHanzi,
} from '@/lib/dictionary/dictionary'
import { phrases, phrasesToSegments } from '@/server/db/schema'
import { unfoldJunction } from '@/server/db/utils'
import { eq, sql } from 'drizzle-orm'
import { doInChunks } from '../../utils'
import { resolvePhraseConflict } from './phrasesConflict'

export abstract class PhrasesService {
  static getKey(charText: string, pinyinText: string) {
    return getKey(charText, pinyinText)
  }
  static async addPhrases(phraseList: PhrasesPostInput[]) {
    function mapExample(phrase: PhrasesPostInput) {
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
      const phraseItems: PhraseInsert[] = []
      const phraseToSegmentLinks: {
        phraseKey: string
        segmentKey: string
        order: number
      }[] = []
      chunk.forEach((phrase) => {
        const pinyinText = normalizePinyin(phrase.pinyinText)
        const phraseKey = this.getKey(
          normalizeHanzi(phrase.charText),
          pinyinText,
        )
        phraseItems.push({
          ...phrase,
          key: phraseKey,
          pinyinTextNoTones: removePinyinToneMarks(pinyinText) ?? '',
          type: phrase.segments?.length ? 'phrase' : 'word',
          ...mapExample(phrase),
        })

        phrase.segments?.forEach((s, index) => {
          const pinyinText = normalizePinyin(s.pinyinText)
          const phraseKey = this.getKey(s.charText, pinyinText)
          phraseItems.push({
            ...s,
            key: phraseKey,
            pinyinTextNoTones: removePinyinToneMarks(pinyinText) ?? '',
            type: 'word',
            ...mapExample(phrase),
          })

          phraseToSegmentLinks.push({
            phraseKey: phraseKey,
            segmentKey: this.getKey(s.charText, normalizePinyin(s.pinyinText)),
            order: index,
          })
        })
      })
      if (phraseItems.length === 0) return 0
      const changesCount = await (
        await db.insert(phrases).values(phraseItems).onConflictDoNothing()
      ).changes
      if (phraseToSegmentLinks.length <= 0) return changesCount

      await db
        .insert(phrasesToSegments)
        .values(
          phraseToSegmentLinks.map((link) => ({
            phraseId: sql`(select ${phrases.id} from ${phrases} where ${phrases.key} = ${link.phraseKey})`,
            segmentId: sql`(select ${phrases.id} from ${phrases} where ${phrases.key} = ${link.segmentKey})`,
            order: link.order,
          })),
        )
        .onConflictDoNothing()
    })
    return result
  }

  private static mapExample(phrase: PhraseSelect): PhrasesGetResultFlat {
    const filteredPhrase = omit(phrase, [
      'exampleCharText',
      'examplePinyinText',
      'exampleTranslation',
    ])
    if (
      !phrase.exampleCharText &&
      !phrase.examplePinyinText &&
      !phrase.exampleTranslation
    ) {
      return filteredPhrase
    }
    return {
      ...filteredPhrase,
      example: {
        charText: phrase.exampleCharText ?? '',
        pinyinText: phrase.examplePinyinText ?? '',
        translation: phrase.exampleTranslation ?? '',
      },
    }
  }
  static mapPhrase(
    phrase: PhraseSelect & {
      phrasesToSegments?: (PhrasesToSegmentsInsert & {
        phrases: PhraseSelect | null
      })[]
    },
  ): PhrasesGetResult {
    if (phrase.phrasesToSegments) {
      const result = unfoldJunction(
        phrase,
        'phrasesToSegments',
        'phrases',
        'segments',
        ['phraseId', 'segmentId'],
        PhrasesService.mapExample,
      )
      return {
        ...PhrasesService.mapExample(result),
        segments: result.segments ?? undefined,
      }
    }
    return {
      ...PhrasesService.mapExample(phrase),
      segments: [],
    }
  }
  static async getPhrases(queryItems: string[]): Promise<PhrasesGetResult[]> {
    if (queryItems.length === 0) return []

    queryItems = unique(queryItems)
      .map((item) => item.trim())
      .filter((item) => item.length > 0)

    const result = (
      await db.query.phrases.findMany({
        where: {
          key: { in: queryItems.map((item) => item) },
        },
        with: {
          phrasesToSegments: {
            with: {
              phrases: true,
            },
          },
        },
      })
    ).map((phrase) => PhrasesService.mapPhrase(phrase))

    return result
  }
  /*
  static async isPhraseInDb(
    charText: string,
    pinyinText: string,
  ): Promise<{ result: true; phrase: PhrasesGetResult } | { result: false }> {
    const phraseKey = this.getKey(charText, pinyinText)
    const phrase = await this.getPhrases([phraseKey])
    return phrase.length > 0
      ? { result: true, phrase: phrase[0] }
      : { result: false }
  }*/

  static async updatePhrase(
    key: string,
    phraseUpdate: PhrasesPutInput,
  ): Promise<PhrasesGetResult | null> {
    const existing = await db.query.phrases.findFirst({
      where: { key },
      with: { phrasesToSegments: { with: { phrases: true } } },
    })

    if (!existing) return null

    const rowUpdate: PhraseUpdate = resolvePhraseConflict(
      existing,
      phraseUpdate,
    )
    await db.update(phrases).set(rowUpdate).where(eq(phrases.id, existing.id))
    await PhrasesService._updatePhraseSegments(existing, phraseUpdate.segments)

    return (await this.getPhrases([existing.key]))[0] ?? null
  }

  static async _updatePhraseSegments(
    existingPhrase: PhraseSelect,
    phraseSegments?: PhrasesPutInput['segments'],
  ) {
    async function getPhrasesByKeys(keys: string[]): Promise<
      {
        id: number
        key: string
      }[]
    > {
      if (keys.length === 0) return []
      return db.query.phrases.findMany({
        where: {
          key: {
            in: keys,
          },
        },
        columns: { id: true, key: true },
      })
    }

    if (Array.isArray(phraseSegments)) {
      const segmentKeys = phraseSegments.map((s, index) => ({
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
        tx.delete(phrasesToSegments)
          .where(eq(phrasesToSegments.phraseId, existingPhrase.id))
          .execute()
        tx.insert(phrasesToSegments)
          .values(persistedPhraseSegments)
          .onConflictDoNothing()
      })
    }
  }

  static rerankPhrases(phraseList: PhrasesGetResult[], query: string) {}
  static async searchPhrases(
    query: string,
    limit: number = 10,
  ): Promise<PhrasesGetResult[]> {
    const buildSearch = {
      isHanzi: containsHanzi(query),
      isPinyin: isPinyin(normalizePinyin(query)),
    }

    const result = (
      await db.query.phrases.findMany({
        where: {
          OR: [
            {
              charText: buildSearch.isHanzi
                ? { like: `%${query}%` }
                : undefined,
            },
            {
              pinyinText:
                !buildSearch.isHanzi && buildSearch.isPinyin
                  ? { like: `%${normalizePinyin(query)}%` }
                  : undefined,
            },
            {
              pinyinTextNoTones: !buildSearch.isHanzi
                ? { like: `%${query}%` }
                : undefined,
            },
            {
              definitions: !buildSearch.isHanzi
                ? { like: `%${query}%` }
                : undefined,
            },
          ],
        },
        with: {
          phrasesToSegments: {
            with: {
              phrases: true,
            },
          },
        },
        orderBy: {
          rank: 'asc',
          hsk: 'asc',
        },
        limit: 500,
      })
    ).map((phrase) => PhrasesService.mapPhrase(phrase))
    return result
  }
  static async clearPhrases() {
    await db.delete(phrasesToSegments).execute()
    await db.delete(phrases).execute()
  }
}
