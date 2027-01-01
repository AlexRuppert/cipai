import { cutSigns } from '../speech/natural/signs'
import type { Sound, SoundRequest } from '../speech/natural/sounds'
import { SAMPLE_RATE } from '../speech/natural/model'
import type { Item, Part } from './items'

/** A sound, and the silence after it in seconds. */
export interface Spoken {
  sound: Sound
  pause: number
}

interface Options {
  makeSound: (request: SoundRequest) => Promise<Sound>
  /**
   * Up to which item all are created, with the created share of the next one such as 3.5, and how many are
   * created for now: equal once nothing is left to do.
   */
  onProgress: (created: number, wanted: number) => void
  /** Resolves when it is worth another try, such as after the app was in the background. */
  beforeRetry: (tries: number) => Promise<void>
  /** It failed several times, so the round cannot go on. */
  onFail: (error: unknown) => void
}

/** So many items are created before they are heard: enough for the longest round of words, but not a whole book. */
const AHEAD = 40
/** With fewer left, more are created. Not one after each item, because the model would start every time. */
const REFILL = 15
/** Going back needs the one before. */
const BEHIND = 2
const MAX_TRIES = 3

/** Creates the sounds of a round one after the other, while the first are already heard. */
export class RoundSounds {
  #items: Item[]
  #options: Options
  /** The parts of each item that were created. */
  #ready = new Map<number, Spoken[][]>()
  /** By item and part, such as "3/0". */
  #waiting = new Map<string, (spoken: Spoken[]) => void>()
  #position = 0
  /** Up to here, sounds are created for now. */
  #limit: number
  #isBusy = false
  #isClosed = false

  constructor(items: Item[], options: Options) {
    this.#items = items
    this.#options = options
    this.#limit = Math.min(items.length, AHEAD)
    void this.#work()
  }

  /** The item that is heard now. What comes after it is created next. */
  moveTo(index: number) {
    this.#position = index
    if (
      !this.#isComplete(index) ||
      this.#limit - index < REFILL ||
      index + AHEAD < this.#limit
    )
      this.#limit = Math.min(this.#items.length, index + AHEAD)
    for (const old of this.#ready.keys())
      if (old < index - BEHIND || old >= this.#limit) this.#ready.delete(old)
    void this.#work()
  }

  has(index: number, part: number) {
    return (
      part >= this.#items[index]!.length || !!this.#ready.get(index)?.[part]
    )
  }

  /** A part of the item that is heard, as soon as it is there. Null after the last one. */
  async get(index: number, part: number): Promise<Spoken[] | null> {
    if (part >= this.#items[index]!.length) return null
    return (
      this.#ready.get(index)?.[part] ??
      new Promise((resolve) => this.#waiting.set(`${index}/${part}`, resolve))
    )
  }

  #isComplete(index: number) {
    return this.#ready.get(index)?.length === this.#items[index]!.length
  }

  close() {
    this.#isClosed = true
  }

  /** The next that is missing, if it is not too far away. */
  #missing() {
    for (let i = this.#position; i < this.#limit; i++)
      if (!this.#isComplete(i)) return i
    return undefined
  }

  #report() {
    const next = this.#missing()
    const share =
      next === undefined
        ? 0
        : (this.#ready.get(next)?.length ?? 0) / this.#items[next]!.length
    this.#options.onProgress((next ?? this.#limit) + share, this.#limit)
  }

  async #work() {
    if (this.#isBusy) return
    this.#isBusy = true
    let tries = 0
    for (;;) {
      if (!this.#isClosed) this.#report()
      const next = this.#missing()
      if (this.#isClosed || next === undefined) break
      try {
        const parts = this.#ready.get(next) ?? []
        const spoken = await this.#create(this.#items[next]![parts.length]!)
        tries = 0
        this.#ready.set(next, [...parts, spoken])
        const key = `${next}/${parts.length}`
        this.#waiting.get(key)?.(spoken)
        this.#waiting.delete(key)
      } catch (error) {
        if (this.#isClosed) break
        if (++tries >= MAX_TRIES) {
          this.#options.onFail(error)
          break
        }
        await this.#options.beforeRetry(tries)
      }
    }
    this.#isBusy = false
  }

  async #create({ signs, voice, pause }: Part): Promise<Spoken[]> {
    const spoken: Spoken[] = []
    let seconds = 0
    for (const some of cutSigns(signs)) {
      const request = { signs: some, voice, speed: 1 }
      const sound = await this.#options.makeSound(request)
      if (this.#isClosed) throw new Error('No longer needed')
      seconds += sound.length / SAMPLE_RATE
      spoken.push({ sound, pause: 0 })
    }
    spoken.at(-1)!.pause = pause(seconds)
    return spoken
  }
}
