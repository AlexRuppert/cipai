import { FlashcardsApi } from '@/lib/api/flashcards'
import { ReaderApi } from '@/lib/api/reader'
import { onOtherUser } from '@/lib/auth/user-change'
import { markOf } from '@/lib/grammar/marked-places'
import {
  countWords,
  statusOf,
  withAdded,
  withKnown,
  wordOf,
  type WordStatus,
} from '@/lib/reader/reading'
import { createLatest } from '@/lib/search/search-state'
import type { ReaderDto } from '@/server/api/reader/reader.schema'
import { grammarStates, loadGrammarStates } from '@/stores/grammar'
import { loadKnownCharacters } from '@/stores/known-characters'
import { savedText } from '@/stores/reader'
import {
  explanationsIn,
  loadHelp,
  prepareText,
  textHelpState,
} from '@/stores/text-help'
import { SvelteSet } from 'svelte/reactivity'
import {
  countPatterns,
  findExpressions,
  findNames,
  findPatterns,
  findReadings,
  isSpecialHere,
  sentencesWith,
} from './helped-text'
import type { ReaderMark } from './marks'
import { piecesAt } from './sentence-parts'
import { joinTokens, overlapping, tokenRanges } from './sentences'
import { wordsToPrepare } from './words-to-prepare'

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
  readonly text = $derived(joinTokens(this.tokens))
  /** Where each token is in the text. */
  readonly ranges = $derived(tokenRanges(this.tokens))
  readonly wordsById = $derived(
    new Map(this.result?.words.map((word) => [word.id, word])),
  )

  /** What AI said about the whole text. */
  readonly helpState = $derived(textHelpState(this.text))
  /** In their order, with what AI said about each. */
  readonly sentences = $derived(
    sentencesWith(this.text, explanationsIn(this.text)),
  )
  /** The number of the sentence of each token. */
  private readonly sentenceNumbers = $derived.by(() => {
    const places = this.sentences.map(({ range }) => range)
    let first = 0
    return this.ranges.map((range) => {
      while (first < places.length - 1 && places[first]![1] <= range[0]) first++
      return first
    })
  })
  private readonly readings = $derived(
    findReadings(this.sentences, this.tokens, this.ranges),
  )
  private readonly names = $derived(
    findNames(this.text, this.helpState?.help?.names ?? [], this.ranges),
  )
  private readonly patterns = $derived(
    findPatterns(this.sentences, this.ranges),
  )
  private readonly expressions = $derived(
    findExpressions(this.sentences, this.ranges),
  )
  private readonly wordHelp = $derived(
    new Map(this.helpState?.help?.words.map((help) => [help.word, help])),
  )

  /** The word of each token, in the same order. */
  readonly words = $derived(
    this.tokens.map((token, index) =>
      wordOf(
        token,
        this.wordsById,
        savedText.value.readings,
        this.readings.get(index),
      ),
    ),
  )
  readonly counts = $derived(countWords(this.words))
  /** By the id of the word, because a text can have the traditional characters. */
  private readonly helpById = $derived(
    new Map(
      this.words.flatMap((word, index) => {
        const help = this.wordHelp.get(this.tokens[index]!.text)
        return word && help ? [[word.id, help] as const] : []
      }),
    ),
  )
  /** What to look at before reading. */
  readonly groups = $derived(
    wordsToPrepare(this.counts, this.helpState?.help, ({ id }) =>
      this.helpById.get(id),
    ),
  )
  /** All grammar that AI found, also what the user knows. */
  readonly grammar = $derived(countPatterns(this.sentences))
  /** How many words and grammar points the user does not know well. */
  readonly countToLearn = $derived(
    this.groups.count +
      this.grammar.filter(({ point }) => !this.isPointKnown(point)).length,
  )
  /** The small marks of words, by their token, as far as they are switched on. */
  readonly marks = $derived.by(() => {
    const { levels, grammarLearning: learning, grammarNew } = savedText.value
    const marks = new Map<number, ReaderMark[]>()
    if (levels)
      for (const [index, word] of this.words.entries()) {
        const help = this.wordHelp.get(this.tokens[index]!.text)
        const isStart = this.expressions
          .get(index)
          ?.some(({ first }) => first === index)
        if (isStart || (word && isSpecialHere(help, word)))
          marks.set(index, ['meaning'])
      }
    for (const [index, patterns] of this.patterns) {
      const found = patterns.map(({ point }) =>
        markOf(point, grammarStates.value, { learning, new: grammarNew }),
      )
      const mark = found.includes('learning') ? 'learning' : found.find(Boolean)
      if (mark) marks.set(index, [...(marks.get(index) ?? []), mark])
    }
    return marks
  })
  /** What AI has explained, to practice after reading. */
  readonly prepared = $derived(
    this.sentences.flatMap(({ text, range, explanation }) =>
      explanation?.parts
        ? {
            text,
            translation: explanation.translation,
            parts: explanation.parts,
            pieces: piecesAt(this.tokens, this.words, range),
          }
        : [],
    ),
  )
  /** Sentences that AI has not explained yet. */
  readonly unprepared = $derived(
    this.sentences.filter(({ needsHelp }) => needsHelp),
  )

  private wanted = ''
  /** Of the saved text, if it is not the one open in the reader. */
  private ownId: number | undefined
  private latest = createLatest()

  /** The text that is open in the reader, or another one with its id. */
  async load(wanted: string, id?: number) {
    this.ownId = id
    const isCurrent = this.latest.start()
    this.wanted = wanted
    this.result = last?.text === wanted ? last.result : null
    if (!wanted) return
    loadKnownCharacters()
    if (!grammarStates.value) loadGrammarStates()
    loadHelp(this.textId, wanted)
    this.isLoading = true
    const loaded = await ReaderApi.read(wanted)
    if (!isCurrent()) return
    this.isLoading = false
    if (loaded) this.show(loaded)
  }

  private get textId() {
    return this.ownId ?? savedText.value.id
  }

  /** A pattern outside the catalogue cannot be known. */
  readonly isPointKnown = (point: string | undefined) =>
    !!point && grammarStates.value?.[point] === 'known'

  /** The number of the sentence around a token. */
  readonly sentenceOf = (index: number) => this.sentenceNumbers[index] ?? 0
  /** The first and last token of a part of the text; -1 if there are none. */
  readonly tokensIn = (range: readonly [number, number]) =>
    overlapping(this.ranges, range)

  /** What AI says about a token besides its sentence. */
  readonly helpAt = (index: number) => ({
    word: this.wordHelp.get(this.tokens[index]?.text ?? ''),
    name: this.names.get(index),
    patterns: this.patterns.get(index) ?? [],
    expressions: this.expressions.get(index) ?? [],
  })

  /** Costs the user tokens, so call it only for a tap. */
  readonly prepare = (isAgain = false) => {
    const isFirst = isAgain || !this.helpState?.help
    const sentences = (isFirst ? this.sentences : this.unprepared)
      .filter(({ isChinese }) => isChinese)
      .map(({ text }) => text)
    const textsOf = (status: WordStatus) => [
      ...new Set(
        this.words.flatMap((word, index) =>
          word && statusOf(word) === status ? this.tokens[index]!.text : [],
        ),
      ),
    ]
    return prepareText(this.text, this.textId, sentences, {
      new: textsOf('new'),
      learning: textsOf('learning'),
    })
  }

  /** Where a word is met first. */
  readonly firstSentenceWith = (id: number) => {
    const index = this.words.findIndex((word) => word?.id === id)
    const sentence = this.sentences[this.sentenceOf(index)]
    return sentence && piecesAt(this.tokens, this.words, sentence.range)
  }

  readonly piecesOfName = (name: string) => {
    const from = this.text.indexOf(name)
    return piecesAt(this.tokens, this.words, [from, from + name.length])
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
    last = { text: this.wanted, result }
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
