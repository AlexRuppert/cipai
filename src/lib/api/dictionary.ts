import type { WordFamily } from '@/lib/characters/word-family'
import type { Correction, EntryContent } from '@/lib/dictionary/entry-content'
import { getKey } from '@/lib/dictionary/dictionary'
import { SEARCHED_FOR } from '@/lib/search/searched-for'
import { createResultCache } from '@/lib/search/result-cache'
import type { ExplainAnswer } from '@/lib/llm/parseExplanation'
import type { SentenceExplanation } from '@/lib/reader/sentence-explanation'
import type { CharacterDto } from '@/server/api/dictionary/characters/characters.schema'
import type { PhraseDto } from '@/server/api/dictionary/phrases/phrases.schema'
import { client } from './client'
import { errorHandler } from './error-handler'
import { cachedBatch, forgetCached } from './item-cache'

const TTL = {
  characters: 5 * 60 * 1000,
  charactersPinyin: 5 * 60 * 1000,
  search: 5 * 60 * 1000,
}

interface FoundEntries {
  results: PhraseDto.Output.Get[]
  /** What was searched instead, if the text itself found nothing. */
  searchedFor?: string
}

const searches = createResultCache<FoundEntries>({
  size: 30,
  ttl: TTL.search,
})

export class LocalDictionaryApi {
  /** Counts up whenever results from before may be outdated. */
  static changes = 0

  /** Null if it failed, unlike characters without details. */
  static async getCharacters(chars: string[]) {
    return cachedBatch<CharacterDto.Output.Get>(
      'dict/characters',
      TTL.characters,
      chars,
      async (missing) => {
        const { data, error } = await client.api.dictionary.characters.get({
          query: { q: missing },
        })
        return errorHandler<CharacterDto.Output.Get[] | null>(null, data, error)
      },
      (item, key) => item.char === key,
    )
  }
  /** For everyone; `null` deletes it. Returns whether it was saved. */
  static async saveMemoryAid(
    { key, char }: { key: string; char: string },
    memoryAid: string | null,
  ): Promise<boolean> {
    const { data, error } = await client.api.dictionary.characters[
      'memory-aid'
    ].put({
      key,
      memoryAid,
    })
    forgetCached('dict/characters', char)
    return errorHandler(null, data, error) !== null
  }
  /** For everyone; `null` deletes it. Returns whether it was saved. */
  static async saveWordFamily(
    { key, char }: { key: string; char: string },
    wordFamily: WordFamily | null,
  ): Promise<boolean> {
    const { data, error } = await client.api.dictionary.characters[
      'word-family'
    ].put({ key, wordFamily })
    forgetCached('dict/characters', char)
    return errorHandler(null, data, error) !== null
  }
  static async getCharactersPinyin(chars: string[]) {
    const found = await cachedBatch(
      'dict/charactersPinyin',
      TTL.charactersPinyin,
      chars,
      async (missing) => {
        const { data, error } =
          await client.api.dictionary.charactersPinyin.get({
            query: { chars: missing },
          })
        return errorHandler([], data, error) ?? []
      },
      (item, key) => item.char === key,
    )
    return found ?? []
  }
  /** Null if the search failed, unlike one that finds nothing. */
  static async find(query: string): Promise<FoundEntries | null> {
    return searches.get(query, async () => {
      const { data, error, response } = await client.api.dictionary.search.get({
        query: { q: query },
      })
      const results = errorHandler<PhraseDto.Output.Get[] | null>(
        null,
        data,
        error,
      )
      const searchedFor = response?.headers.get(SEARCHED_FOR) ?? undefined
      return results && { results, searchedFor }
    })
  }
  static async search(query: string) {
    return (await LocalDictionaryApi.find(query))?.results ?? null
  }
  /** The entry of a word named by AI, whose pinyin may differ from the dictionary. */
  static async findWord(word: { charText: string; pinyinText: string }) {
    const key = getKey(word.charText, word.pinyinText)
    const found = (await LocalDictionaryApi.search(word.charText)) ?? []
    return (
      found.find((phrase) => phrase.key === key) ??
      found.find((phrase) => phrase.charText === word.charText) ??
      null
    )
  }
  /** Call when results may differ now: they contain what is in the user's library. */
  static forgetSearches() {
    searches.clear()
    LocalDictionaryApi.changes++
  }
  static async addPhrases(phrases: PhraseDto.Input.Post[]) {
    const { data, error } = await client.api.dictionary.phrases.post({
      phrases: phrases,
    })
    return errorHandler<{ id: number; key: string }[]>([], data, error)
  }
  /**
   * Corrects an AI entry for everyone. `conflict` means that somebody else changed the
   * same; the phrase is then the entry as it is now.
   */
  static async correctPhrase(
    key: string,
    from: EntryContent,
    changes: Correction,
  ): Promise<
    | { status: 'saved' | 'conflict'; phrase: PhraseDto.Output.Get }
    | { status: 'failed' }
  > {
    const { data, error } = await client.api.dictionary.phrases.correction.put({
      key,
      from,
      changes,
    })
    LocalDictionaryApi.forgetSearches()
    if (error?.status === 409)
      return { status: 'conflict', phrase: error.value }
    const phrase = errorHandler<PhraseDto.Output.Get | null>(null, data, error)
    return phrase ? { status: 'saved', phrase } : { status: 'failed' }
  }
  /**
   * Saves what AI wrote for everyone. `null` deletes the explanation, `undefined` keeps it. `missing`
   * means that the word is not in the dictionary, such as a new answer of AI search.
   */
  static async saveExplanation(
    key: string,
    explanation: ExplainAnswer['explanation'] | null | undefined,
    additions: Omit<ExplainAnswer, 'explanation'> = {},
  ): Promise<
    | { status: 'saved'; phrase: PhraseDto.Output.Get }
    | { status: 'missing' | 'failed' }
  > {
    const { data, error } = await client.api.dictionary.phrases.explanation.put(
      { key, explanation, ...additions },
    )
    LocalDictionaryApi.forgetSearches()
    if (error?.status === 404) return { status: 'missing' }
    const phrase = errorHandler<PhraseDto.Output.Get | null>(null, data, error)
    return phrase ? { status: 'saved', phrase } : { status: 'failed' }
  }
  /**
   * Saves for everyone what AI says about the example of an entry; `null` deletes it. `missing`
   * means that the dictionary has no such entry with this example.
   */
  static async saveExampleExplanation(
    key: string,
    sentence: string,
    explanation: SentenceExplanation | null,
  ): Promise<'saved' | 'missing' | 'failed'> {
    const { data, error } = await client.api.dictionary.phrases[
      'example-explanation'
    ].put({ key, sentence, explanation })
    LocalDictionaryApi.forgetSearches()
    if (error?.status === 404) return 'missing'
    return errorHandler(null, data, error) ? 'saved' : 'failed'
  }
  /** Not cached: a removed phrase that is added again gets a new id. */
  static async phrasesIdsByKeys(keys: string[]) {
    const { data, error } = await client.api.dictionary.phrases.ids.get({
      query: { keys },
    })
    return errorHandler<{ id: number; key: string }[]>([], data, error)
  }
}
