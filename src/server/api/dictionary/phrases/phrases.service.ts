import {
  normalizePinyin,
  removePinyinToneMarks,
  toSearchPinyin,
  hasToneMarks,
} from '@/lib/dictionary/pinyin'
import db from '@/server/db/connection'
import { sort, unique } from 'radashi'
import { PhraseDto, PhraseToSegmentsDto } from './phrases.schema'

import { containsHanzi, getKey } from '@/lib/dictionary/dictionary'
import {
  canBePinyin,
  essence,
  correct,
  formsOf,
  isPinyinWord,
  simplify,
  withoutFillers,
  withUmlaut,
  type SearchForm,
} from './search-forms'
import { rankMatches, type SearchCandidate } from './search-ranking'
import {
  flashcardsTable,
  phrasesTable,
  phrasesToSegmentsTable,
  type SegmentsType,
} from '@/server/db/schema'
import { contains } from '@/server/db/contains'
import { listed } from '@/server/db/listed'
import { unfoldJunction } from '@/server/db/junction'
import { and, eq, inArray, or, sql, type SQL } from 'drizzle-orm'
import {
  doInChunks,
  mapProp,
  normalizeQueryStringArray,
} from '../../collection'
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
/** Letters of a word before its end or its errors are guessed. */
const MIN_START = 4
/** The most frequent words that start with what was typed. */
const MAX_ENDINGS = 4
/** Longer texts are sentences, for the reader. */
const MAX_GUESSED_LENGTH = 80

const candidateColumns = {
  id: phrasesTable.id,
  charText: phrasesTable.charText,
  pinyinText: phrasesTable.pinyinText,
  pinyinTextNoTones: phrasesTable.pinyinTextNoTones,
  rank: phrasesTable.rank,
  hsk: phrasesTable.hsk,
  definitions: phrasesTable.definitions,
}
type Candidate = SearchCandidate & { id: number }

/** As typed, apart from case and the invisible spaces of the source dictionary. */
const comparable = (text: string) =>
  text.normalize('NFC').replaceAll('\u200b', '').toLowerCase()

/** Any of the texts, each with all of its words. */
const anyOf = (forms: SearchForm[]) =>
  forms
    .map(({ text }) => allTerms(text))
    .filter(Boolean)
    .map((terms) => `(${terms})`)
    .join(' OR ')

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
  /** Entries that exist already stay as they are. */
  static async addPhrases(phraseList: PhraseDto.Input.Post[]) {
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
        const added = tx
          .insert(phrasesTable)
          .values(phraseItems)
          .onConflictDoNothing()
          .returning({ key: phrasesTable.key })
          .all()
        const addedKeys = new Set(added.map(({ key }) => key))
        // an entry that existed before keeps its own segments
        const links = phraseToSegmentLinks.filter(({ phraseKey }) =>
          addedKeys.has(phraseKey),
        )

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
  /** Says for each part of the phrases whether the user has it. */
  static withOwnParts<T extends Pick<PhraseDto.Output.Get, 'segments'>>(
    phrases: T[],
    userId: string,
  ): T[] {
    const parts = phrases.flatMap(({ segments }) => segments)
    if (!parts.length) return phrases
    const own = new Set(
      db
        .select({ id: flashcardsTable.phraseId })
        .from(flashcardsTable)
        .where(
          and(
            eq(flashcardsTable.userId, userId),
            inArray(flashcardsTable.phraseId, listed(mapProp(parts, 'id'))),
          ),
        )
        .all()
        .map(({ id }) => id),
    )
    return phrases.map((phrase) => ({
      ...phrase,
      segments: phrase.segments.map((segment) => ({
        ...segment,
        hasFlashcards: own.has(segment.id),
      })),
    }))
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
  private static matchConditions(query: string, forms: SearchForm[]) {
    if (containsHanzi(query)) {
      return { inText: contains(phrasesTable.charText, query) }
    }
    const { pinyin, hasTones } = toSearchPinyin(query)
    const letters = removePinyinToneMarks(pinyin) ?? ''
    const column = hasTones
      ? phrasesTable.pinyinText
      : phrasesTable.pinyinTextNoTones
    const other = withUmlaut(pinyin)
    // the typed words as they are, because the forms are without brackets and the like
    const terms = anyOf([{ text: query, penalty: 0 }, ...forms])
    return {
      // an empty pattern would match every phrase
      inText: canBePinyin(letters)
        ? or(
            contains(column, pinyin),
            other ? contains(column, other) : undefined,
          )
        : undefined,
      inDefinitions: terms
        ? sql`${phrasesTable.id} IN (SELECT rowid FROM phrases_definitions_fts WHERE phrases_definitions_fts MATCH ${terms})`
        : undefined,
    }
  }

  /** All matches in the given part of the phrases, most frequent words first. */
  private static findMatches(
    query: string,
    scope: SQL | undefined,
    limit = -1,
    forms = formsOf(query),
  ): Candidate[] {
    query = query.replaceAll('\0', '').trim() // the index fails at a NUL
    if (query.length === 0) return []
    const { inText, inDefinitions } = PhrasesService.matchConditions(
      query,
      forms,
    )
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

  /** What the typed tones find, or without them if no word has exactly these. */
  private static findWithTones(
    query: string,
    scope: SQL | undefined,
    limit: number,
    forms: SearchForm[],
  ): Candidate[] {
    const found = PhrasesService.findMatches(query, scope, limit, forms)
    const { pinyin, hasTones } = toSearchPinyin(query)
    if (!hasTones || containsHanzi(query)) return found
    if (found.some(({ pinyinText }) => pinyinText === pinyin)) return found
    const letters = removePinyinToneMarks(pinyin) ?? ''
    if (!canBePinyin(letters)) return found
    const others = PhrasesService.findMatches(letters, scope, limit, [])
    return unique([...found, ...others], ({ id }) => id)
  }

  /** The words of the meanings in which `condition` holds, with the number of their entries. */
  private static knownWords(condition: SQL): { term: string; count: number }[] {
    return db.all(
      sql`SELECT term, doc AS count FROM phrases_definitions_words WHERE ${condition}`,
    )
  }

  /**
   * Other texts to try if nothing was found, the most similar one first. `isGuess` means that the
   * user should see what was searched instead.
   */
  private static *alternatives(
    query: string,
  ): Generator<{ query: string; forms?: SearchForm[]; isGuess: boolean }> {
    const simplified = simplify(query)
    if (simplified) yield { query: simplified, isGuess: false }
    const words = essence(query).split(' ')
    if (containsHanzi(query) || !words.every((word) => /^[a-z'-]+$/.test(word)))
      return

    // pinyin of a sentence, such as "duo shao qian", is not a wrong English word
    if (words.length > 1 && words.every(isPinyinWord)) return

    const last = words.at(-1)!
    if (last.length >= MIN_START) {
      const longer = PhrasesService.knownWords(
        sql`term > ${last} AND term < ${`${last}{`} ORDER BY doc DESC LIMIT ${MAX_ENDINGS}`,
      ).map(({ term }) => words.with(-1, term).join(' '))
      yield {
        query,
        forms: longer.map((text) => ({ text, penalty: 0 })),
        isGuess: false,
      }
    }

    const corrected = words.map((word) => {
      if (word.length < MIN_START) return word
      const [known] = PhrasesService.knownWords(sql`term = ${word}`)
      if (known) return word
      // the first letter is almost always right, which leaves few words to compare
      const start = word[0]!
      const next = String.fromCharCode(start.charCodeAt(0) + 1)
      const similar = PhrasesService.knownWords(
        sql`term >= ${start} AND term < ${next}`,
      )
      return correct(word, similar) ?? word
    })
    if (corrected.join(' ') !== words.join(' '))
      yield { query: corrected.join(' '), isGuess: true }

    const telling = withoutFillers(corrected)
    if (telling.length < 1 || words.length < 2) return
    if (telling.length < corrected.length)
      yield { query: telling.join(' '), isGuess: true }
    const counts = telling.flatMap((word) =>
      PhrasesService.knownWords(sql`term = ${word}`),
    )
    const [rarest] = sort(counts, ({ count }) => count)
    if (rarest) yield { query: rarest.term, isGuess: true }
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

  /** The best matches in the dictionary, which hides retired phrases. */
  private static findBest(query: string, forms = formsOf(query)): number[] {
    const candidates = PhrasesService.findWithTones(
      query,
      eq(phrasesTable.isRetired, false),
      MAX_CANDIDATES,
      forms,
    )
    if (candidates.length >= MAX_CANDIDATES) {
      candidates.push(...PhrasesService.findExact(query))
    }
    return rankMatches(
      unique(candidates, ({ id }) => id),
      query,
      forms,
    )
      .slice(0, MAX_RESULTS)
      .map(({ id }) => id)
  }

  static async searchPhrases(
    query: string,
    userId: string,
  ): Promise<PhraseDto.Output.Get[]> {
    return (await PhrasesService.search(query, userId)).results
  }

  /** Searches the dictionary. `searchedFor` is set if the text found nothing, but a similar one did. */
  static async search(
    query: string,
    userId: string,
  ): Promise<{ results: PhraseDto.Output.Get[]; searchedFor?: string }> {
    const ids = PhrasesService.findBest(query)
    if (ids.length)
      return { results: await PhrasesService.loadResults(ids, userId) }
    if (!query.trim() || query.length > MAX_GUESSED_LENGTH)
      return { results: [] }
    for (const other of PhrasesService.alternatives(query)) {
      const found = PhrasesService.findBest(other.query, other.forms)
      if (!found.length) continue
      return {
        results: await PhrasesService.loadResults(found, userId),
        ...(other.isGuess && { searchedFor: other.query }),
      }
    }
    return { results: [] }
  }

  private static async loadResults(
    ids: number[],
    userId: string,
  ): Promise<PhraseDto.Output.Get[]> {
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
    const results = ids
      .map((id) => byId.get(id))
      .filter((phrase) => !!phrase)
      .map((phrase) => PhrasesService.mapDbToDtoPhrase(phrase))
    return PhrasesService.withOwnParts(results, userId)
  }
  static async clearPhrases() {
    await db.delete(phrasesToSegmentsTable).execute()
    await db.delete(phrasesTable).execute()
  }
}
