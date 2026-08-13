import {
  isPinyin,
  normalizePinyin,
  removePinyinToneMarks,
} from '@/lib/dictionary/pinyin'
import db from '@/server/db/connection'
import { eq, inArray, or, and } from 'drizzle-orm/sqlite-core/expressions'
import { unique, group, fork, omit } from 'radashi'
import type {
  PhraseInsert,
  PhrasesGetResult,
  PhrasesPostInput,
  PhraseSelect,
  PhrasesGetResultFlat,
  SegmentsGetResult,
  PhrasesToSegmentsInsert,
} from './phrases.schema'

import {
  characterComponents,
  phrases,
  phrasesToSegments,
  type PhrasesType,
  type PhrasesTypeEnum,
} from '@/server/db/schema'
import { like, sql } from 'drizzle-orm'
import { cluster, parallel } from 'radashi'
import { containsHanzi, normalizeHanzi } from '@/lib/dictionary/dictionary'
import { doInChunks } from '../../utils'
import { unfoldJunction } from '@/server/db/utils'

export abstract class PhrasesService {
  static getKey(charText: string, pinyinText: string) {
    return `${normalizeHanzi(charText)}-${normalizePinyin(pinyinText)}`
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
  private static mapPhrase(
    phrase: PhraseSelect & {
      phrasesToSegments: (PhrasesToSegmentsInsert & {
        phrases: PhraseSelect | null
      })[]
    },
  ): PhrasesGetResult {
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
      segments: result.segments,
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

  static rerankPhrases(phraseList: PhrasesGetResult[], query: string) {}
  static async searchPhrases(
    query: string,
    limit: number = 10,
  ): Promise<PhrasesGetResult[]> {
    const buildSearch = {
      isHanzi: containsHanzi(query),
      isPinyin: isPinyin(normalizePinyin(query)),
    }
    console.log(
      buildSearch.isPinyin,
      buildSearch.isHanzi,
      query,
      normalizePinyin(query),
    )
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
