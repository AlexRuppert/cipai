import { FlashcardsApi } from '@/lib/api/flashcards'
import { ReaderApi } from '@/lib/api/reader'
import { onOtherUser } from '@/lib/auth/user-change'
import {
  countWords,
  findNewWords,
  withAdded,
  withKnown,
  wordOf,
} from '@/lib/reader/reading'
import { createLatest } from '@/lib/search/search-state'
import type { ReaderDto } from '@/server/api/reader/reader.schema'
import { loadKnownCharacters } from '@/stores/known-characters'
import { savedText } from '@/stores/reader'
import { loadExplanations } from '@/stores/sentence-explanations'
import { SvelteSet } from 'svelte/reactivity'

/** Shown at once when the user returns, while what they know is loaded again. */
let last: { text: string; result: ReaderDto.Output } | null = null
onOtherUser(() => (last = null))

/** The words of the open text and what the user knows of them. Ends with the screen that created it. */
export class LoadedText {
  result = $state.raw<ReaderDto.Output | null>(null)
  isLoading = $state<boolean>(false)
  /** Words added to the library from their cards. */
  readonly addedKeys = new SvelteSet<string>()

  readonly tokens = $derived(this.result?.tokens ?? [])
  readonly wordsById = $derived(
    new Map(this.result?.words.map((word) => [word.id, word])),
  )
  /** The word of each token, in the same order. */
  readonly words = $derived(
    this.tokens.map((token) =>
      wordOf(token, this.wordsById, savedText.value.readings),
    ),
  )
  readonly counts = $derived(countWords(this.words))
  readonly newWords = $derived(findNewWords(this.counts))

  private text = ''
  private latest = createLatest()

  async load(wanted: string) {
    const isCurrent = this.latest.start()
    this.text = wanted
    this.result = last?.text === wanted ? last.result : null
    if (!wanted) return
    loadKnownCharacters()
    loadExplanations(savedText.value.id, wanted)
    this.isLoading = true
    const loaded = await ReaderApi.read(wanted)
    if (!isCurrent()) return
    this.isLoading = false
    if (loaded) this.show(loaded)
  }

  readonly markAdded = (key: string) => {
    this.addedKeys.add(key)
    this.change((words) =>
      withAdded(words, (word) => word.key === key && word.level === null),
    )
  }

  /** Adds words to the library. Returns whether it worked. */
  readonly addAll = async (chosen: ReaderDto.Word[], tagNames: string[]) => {
    const ids = chosen.map(({ id }) => id)
    if ((await FlashcardsApi.createMany(ids, tagNames)) === null) return false
    const added = new Set(ids)
    this.change((words) => withAdded(words, ({ id }) => added.has(id)))
    return true
  }

  /** Returns whether it worked. */
  readonly setKnown = async (chosen: ReaderDto.Word[], isKnown: boolean) => {
    const ids = chosen.map(({ id }) => id)
    const saved = await ReaderApi.setKnown(ids, isKnown)
    if (!saved) return false
    this.change((words) => withKnown(words, saved, isKnown))
    loadKnownCharacters()
    return true
  }

  private show(result: ReaderDto.Output) {
    this.result = result
    last = { text: this.text, result }
  }

  private change(update: (words: ReaderDto.Word[]) => ReaderDto.Word[]) {
    if (!this.result) return
    if (this.isLoading) {
      // what is still being loaded does not know about this change
      this.latest.start()
      this.isLoading = false
    }
    this.show({ ...this.result, words: update(this.result.words) })
  }
}
