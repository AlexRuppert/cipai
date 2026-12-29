import type { TextSentence } from '@/lib/reader/helped-text'
import {
  nextSpoken,
  pauseAfter,
  SHORT_PAUSE,
  SLOW_RATE,
  stepsFor,
  type PlaybackOptions,
} from '@/lib/reader/playback'
import type { Range } from '@/lib/reader/sentences'
import { speak, stopReading } from './tts'

interface Source {
  sentences: () => TextSentence[]
  /** The words of a sentence, for cutting it into parts. */
  wordsIn: (range: Range) => string[]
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
  isRepeating = $state<boolean>(false)
  /** What is heard right now, or can be repeated. */
  range = $state.raw<Range | null>(null)

  #step = 0
  #timer: ReturnType<typeof setTimeout> | undefined
  #source: Source

  constructor(source: Source) {
    this.#source = source
  }

  /** Call it in the handler of a tap, or Safari stays silent. */
  play(position = this.position) {
    const next = this.#find(position, 0)
    if (!next) return
    const [start] = next.range
    if (start !== this.position) this.#step = 0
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
    this.#step = 0
  }

  /** To the next sentence or the one before. Keeps playing, or stays silent. */
  skip(by: 1 | -1) {
    const next = this.#find(this.position, by)
    // before the first one, it starts again
    if (next || by === -1) this.#goTo(next ?? this.#find(this.position, 0))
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
    this.range = sentence.range
    if (this.isPlaying) this.#speak()
  }

  #halt() {
    clearTimeout(this.#timer)
    stopReading()
  }

  #steps() {
    const sentence = this.#find(this.position, 0)
    if (!sentence) return []
    const words = this.#source.wordsIn(sentence.range)
    return stepsFor(sentence, words, this.#source.options())
  }

  #speak() {
    clearTimeout(this.#timer)
    const sentence = this.#find(this.position, 0)
    const step = this.#steps()[this.#step]
    if (!sentence || !step) return this.pause()
    this.range = step.range
    const [start] = sentence.range
    const text = sentence.text.slice(
      step.range[0] - start,
      step.range[1] - start,
    )
    const began = performance.now()
    speak(text, this.#source.options().slow ? SLOW_RATE : 1, {
      onEnd: () => {
        const wait = step.hasPause
          ? pauseAfter(performance.now() - began)
          : SHORT_PAUSE
        this.#timer = setTimeout(() => this.#advance(), wait)
      },
      onStop: () => this.pause(),
    })
  }

  #advance() {
    if (this.#step + 1 < this.#steps().length) {
      this.#step++
      return this.#speak()
    }
    this.#step = 0
    if (!this.isRepeating) {
      const next = this.#find(this.position, 1)
      if (!next) return this.pause()
      this.position = next.range[0]
    }
    this.#speak()
  }
}
