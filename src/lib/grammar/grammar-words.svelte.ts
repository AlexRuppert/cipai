import { FlashcardsApi } from '@/lib/api/flashcards'
import { ReaderApi } from '@/lib/api/reader'
import { statusOf } from '@/lib/reader/reading'
import type { ReaderDto } from '@/server/api/reader/reader.schema'
import { createLatest } from '@/lib/search/search-state'
import { SvelteSet } from 'svelte/reactivity'
import { findEntry, isBasicWord, type MarkedWord } from './grammar'

/** The dictionary entries of the words on a grammar screen, and what the user knows of them. */
export class GrammarWords {
  #entries = $state.raw<ReadonlyMap<string, ReaderDto.Word[]>>(new Map())
  #latest = createLatest()
  /** Failed means that the words are shown, but cannot be opened or added. */
  state = $state<'loading' | 'ready' | 'failed'>('loading')
  isAdding = $state<boolean>(false)
  readonly addedKeys = new SvelteSet<string>()

  /** What is there already stays until the new entries arrive, and if they do not. */
  async load(words: MarkedWord[]) {
    const isCurrent = this.#latest.start()
    if (this.state === 'failed') this.state = 'loading'
    const texts = words.filter(({ pinyin }) => pinyin).map(({ text }) => text)
    const found = await ReaderApi.findListed([...new Set(texts)])
    if (!isCurrent()) return
    if (found) {
      this.#entries = Map.groupBy(found.words, (w) => w.charText)
      this.state = 'ready'
    } else if (this.state !== 'ready') this.state = 'failed'
  }

  entry(word: MarkedWord): ReaderDto.Word | undefined {
    return findEntry(word, this.#entries.get(word.text) ?? [])
  }

  /** Like `missing`, with those that were added here. */
  newIn(words: MarkedWord[]): ReaderDto.Word[] {
    const entries = words.flatMap((word) => this.entry(word) ?? [])
    return [...new Set(entries)].filter(
      (entry) => statusOf(entry) === 'new' && !isBasicWord(entry.charText),
    )
  }

  /** The entries that are neither in the library, marked as known nor very basic, each once. */
  missing = (words: MarkedWord[]): ReaderDto.Word[] =>
    this.newIn(words).filter(({ key }) => !this.addedKeys.has(key))

  /** False also while loading, and for words that the dictionary lacks. */
  hasAll = (words: MarkedWord[]) =>
    words.every((word) => this.entry(word)) && !this.missing(words).length

  async add(entries: ReaderDto.Word[]) {
    if (this.isAdding || !entries.length) return
    this.isAdding = true
    const count = await FlashcardsApi.createMany(entries.map(({ id }) => id))
    this.isAdding = false
    if (count !== null) entries.forEach(({ key }) => this.addedKeys.add(key))
  }
}
