import { FlashcardsApi } from '@/lib/api/flashcards'
import { ReaderApi } from '@/lib/api/reader'
import { withKnown } from '@/lib/reader/reading'
import { createLatest } from '@/lib/search/search-state'
import type { ReaderDto } from '@/server/api/reader/reader.schema'
import { MAX_WORD_LENGTH } from '@/lib/reader/reading'

/** What the dictionary and the library say about the words of a list. */
export class LookedUp {
  isLoading = $state<boolean>(false)
  hasFailed = $state<boolean>(false)
  /** Null until something was found out. */
  private entries = $state.raw<Map<string, ReaderDto.Word[]> | null>(null)
  private latest = createLatest()

  get isReady() {
    return this.entries !== null
  }

  readonly readingsOf = (text: string): ReaderDto.Word[] =>
    this.entries?.get(text) ?? []

  /** Returns whether it worked. What was there before stays until then. */
  async load(words: string[]): Promise<boolean> {
    const isCurrent = this.latest.start()
    const texts = [...new Set(words)].filter(
      (text) => text.length <= MAX_WORD_LENGTH,
    )
    this.isLoading = true
    this.hasFailed = false
    const found = await ReaderApi.findListed(texts)
    if (!isCurrent()) return false
    this.isLoading = false
    this.hasFailed = !found
    if (!found) return false
    const byId = new Map(found.words.map((word) => [word.id, word]))
    this.entries = new Map(
      texts.map((text, index) => [
        text,
        (found.ids[index] ?? []).flatMap((id) => byId.get(id) ?? []),
      ]),
    )
    return true
  }

  /** Adds words to the library. Returns whether it worked. */
  async add(words: ReaderDto.Word[], tagNames: string[]): Promise<boolean> {
    const ids = words.map(({ id }) => id)
    if ((await FlashcardsApi.createMany(ids, tagNames)) === null) return false
    const added = new Set(ids)
    this.change((all) =>
      all.map((word) =>
        added.has(word.id) ? { ...word, level: 0, hasFlashcards: true } : word,
      ),
    )
    return true
  }

  /** One that was added on its card. */
  markAdded(key: string) {
    this.change((all) =>
      all.map((word) =>
        word.key === key ? { ...word, level: 0, hasFlashcards: true } : word,
      ),
    )
  }

  async markKnown(words: ReaderDto.Word[]): Promise<boolean> {
    const ids = words.map(({ id }) => id)
    const saved = await ReaderApi.setKnown(ids, true)
    if (!saved) return false
    this.change((all) => withKnown(all, saved, true))
    return true
  }

  private change(update: (words: ReaderDto.Word[]) => ReaderDto.Word[]) {
    if (!this.entries) return
    if (this.isLoading) {
      // what is still being loaded does not know about this change
      this.latest.start()
      this.isLoading = false
    }
    this.entries = new Map(
      [...this.entries].map(([text, words]) => [text, update(words)]),
    )
  }
}
