import type { TextSentence } from '@/lib/reader/helped-text'
import {
  nextSpoken,
  pauseAfter,
  SLOW_RATE,
  stepsFor,
  type PlaybackOptions,
} from '@/lib/reader/playback'
import type { Range } from '@/lib/reader/sentences'
import type { ReadWord } from './natural/sentence-tones'
import { prepareReading, speak, stopReading, type Reading } from './tts'

/** What is prepared while something is heard, so that there is no gap, even after skipping. */
const STEPS_AHEAD = 4

interface Source {
  sentences: () => TextSentence[]
  /** The words of a sentence or of a part of it, with their pinyin. */
  wordsIn: (range: Range) => ReadWord[]
  options: () => PlaybackOptions
}

/** Reads a text sentence by sentence. Create one for each open text, and stop it with the screen. */
export class TextPlayer {
  /**
   * Where the sentence starts that is read or comes next. Not its number, which changes when AI joins
   * sentences. Null while the player is closed.
   */
  position = $state<number | null>(null)
  isPlaying = $state<boolean>(false)
  /** The sentence was read to its end, and the user decides what comes next. */
  isDone = $state<boolean>(false)
  /** What is heard right now, or can be repeated. */
  range = $state.raw<Range | null>(null)

  #step = 0
  #timer: ReturnType<typeof setTimeout> | undefined
  #source: Source

  constructor(source: Source) {
    this.#source = source
  }

  /**
   * Starts at this place, or goes on: with the next sentence if this one is done. Call it in the
   * handler of a tap, or Safari stays silent.
   */
  play(position?: number) {
    const following =
      position === undefined && this.isDone
        ? this.#find(this.position, 1)
        : undefined
    const next = following ?? this.#find(position ?? this.position, 0)
    if (!next) return
    const [start] = next.range
    if (start !== this.position) this.#step = 0
    this.isDone = false
    this.position = start
    this.isPlaying = true
    this.#speak()
  }

  /** Goes on with the same part later. */
  pause() {
    this.#halt()
    this.isPlaying = false
  }

  close() {
    this.pause()
    this.position = null
    this.range = null
    this.isDone = false
    this.#step = 0
  }

  /** To the next sentence or the one before. Stays silent only if the user paused. */
  skip(by: 1 | -1) {
    const next = this.#find(this.position, by)
    if (!next && by === 1) return
    if (this.isDone) this.isPlaying = true
    // before the first one, it starts again
    this.#goTo(next ?? this.#find(this.position, 0))
  }

  /** Reads this sentence from its start. */
  again() {
    this.isPlaying = true
    this.restart()
  }

  /** To the sentence at this place, without reading it. Changes nothing within the same sentence. */
  moveTo(position: number) {
    const next = this.#find(position, 0)
    const here = this.#find(this.position, 0)
    if (!next || !here || next.range[0] === here.range[0]) return
    this.pause()
    this.#goTo(next)
  }

  /** After another way to read was chosen: it starts with this sentence. */
  restart() {
    this.#goTo(this.#find(this.position, 0))
  }

  /** The sentence at this place, or the Chinese one after or before it. */
  #find(position: number | null, by: 0 | 1 | -1): TextSentence | undefined {
    if (position === null) return undefined
    const sentences = this.#source.sentences()
    const here = sentences.findIndex(({ range }) => range[1] > position)
    if (here < 0) return undefined
    const next = nextSpoken(sentences, by ? here : here - 1, by || 1)
    return next === undefined ? undefined : sentences[next]
  }

  #goTo(sentence: TextSentence | undefined) {
    if (!sentence) return
    this.#halt()
    this.position = sentence.range[0]
    this.#step = 0
    this.isDone = false
    this.range = sentence.range
    if (this.isPlaying) this.#speak()
  }

  #halt() {
    clearTimeout(this.#timer)
    stopReading()
  }

  /** Creates the first sounds from this place on, so that the player can start at once. */
  prepare(position: number) {
    if (!this.isPlaying) prepareReading(this.#readingsFrom(position, 0))
  }

  #stepsOf(sentence: TextSentence | undefined) {
    if (!sentence) return []
    const words = this.#source.wordsIn(sentence.range).map(({ text }) => text)
    return stepsFor(sentence, words, this.#source.options())
  }

  #steps() {
    return this.#stepsOf(this.#find(this.position, 0))
  }

  #readingOf(sentence: TextSentence, range: Range): Reading {
    const [start] = sentence.range
    return {
      text: sentence.text.slice(range[0] - start, range[1] - start),
      place: 'reader',
      words: this.#source.wordsIn(range),
      rate: this.#source.options().slow ? SLOW_RATE : 1,
    }
  }

  /** What is heard from this step of a sentence on. */
  #readingsFrom(position: number, step: number): Reading[] {
    const readings: Reading[] = []
    let sentence = this.#find(position, 0)
    for (let from = step; sentence; from = 0) {
      for (const { range } of this.#stepsOf(sentence).slice(from)) {
        readings.push(this.#readingOf(sentence, range))
        if (readings.length === STEPS_AHEAD) return readings
      }
      sentence = this.#find(sentence.range[0], 1)
    }
    return readings
  }

  #speak() {
    clearTimeout(this.#timer)
    const sentence = this.#find(this.position, 0)
    const step = this.#steps()[this.#step]
    if (!sentence || !step) return this.pause()
    this.range = step.range
    speak(this.#readingOf(sentence, step.range), {
      onEnd: (spokenMs) => {
        // something else may have been chosen meanwhile
        const { pause } = this.#steps()[this.#step] ?? step
        this.#timer = setTimeout(
          () => this.#advance(),
          pauseAfter(pause, spokenMs),
        )
      },
      onStop: () => this.pause(),
    })
    prepareReading(this.#readingsFrom(sentence.range[0], this.#step + 1))
  }

  #advance() {
    if (this.#step + 1 < this.#steps().length) {
      this.#step++
      return this.#speak()
    }
    this.#step = 0
    const { afterSentence } = this.#source.options()
    if (afterSentence === 'stop') {
      this.isDone = true
      return this.pause()
    }
    if (afterSentence !== 'repeat') {
      const next = this.#find(this.position, 1)
      if (!next) return this.pause()
      this.position = next.range[0]
    }
    this.#speak()
  }
}
