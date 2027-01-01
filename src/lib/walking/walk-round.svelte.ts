import { closeEngine } from '../speech/natural/engine'
import { isPlaying } from '../speech/natural/player'
import { describe, report } from '../speech/natural/report'
import { findKeptSound, makeKeptSound } from '../speech/natural/voice'
import { becomesVisible, keepScreenOn } from '../visible'
import type { Item } from './items'
import { playRound, type RoundControls } from './round-player'
import { RoundSounds } from './round-sounds'

interface Plan {
  items: Item[]
  /** Where it starts, from 0. */
  first?: number
  /** Of an item, from 0, on the locked screen. */
  title: (index: number) => string
  /** The round begins to play, with this item. */
  onStart?: (first: number) => void
  onItem?: (index: number) => void
  /** The user wants to hear it again. */
  onBack?: (index: number) => void
  onEnd?: () => void
}

/** One round: its sounds are created from the beginning on, also before it starts. Close it with the screen. */
export class WalkRound {
  #phase = $state<'before' | 'playing' | 'over'>('before')
  #position = $state(0)
  /** Those that began. */
  #heard = $state.raw<ReadonlySet<number>>(new Set())
  #repeated = $state.raw<ReadonlySet<number>>(new Set())
  #isPlaying = $state(false)
  #isWaiting = $state(false)
  #created = $state(0)
  #wanted = $state(0)
  #isResting = false
  #hasFailed = $state(false)
  #sounds: RoundSounds
  #controls: RoundControls | null = null
  #letScreenOff: (() => void) | null = keepScreenOn()
  #plan: Plan

  constructor(plan: Plan) {
    this.#plan = plan
    this.#position = plan.first ?? 0
    this.#sounds = new RoundSounds(
      plan.items,
      {
        makeSound: makeKeptSound,
        findKept: findKeptSound,
        onProgress: (created, wanted) => this.#showProgress(created, wanted),
        // once at once, also in the background, where creating goes on while the round plays
        beforeRetry: (tries) =>
          isPlaying() && tries === 1 ? Promise.resolve() : becomesVisible(),
        onFail: (error) => {
          console.warn('The round could not be created', error)
          report('round: failed', { error: describe(error) })
          this.#hasFailed = true
          this.close()
        },
      },
      this.#position,
    )
  }

  get phase() {
    return this.#phase
  }
  /** The number of the item that is heard, from 0. */
  get position() {
    return this.#position
  }
  get total() {
    return this.#plan.items.length
  }
  /** Also those that were skipped one by one, but not what a jump left out. */
  get heard() {
    return this.#heard
  }
  get repeated() {
    return this.#repeated
  }
  get isPlaying() {
    return this.#isPlaying
  }
  /** The next sound is not there yet. */
  get isWaiting() {
    return this.#isWaiting
  }
  /** Up to which item the sounds exist, with the share of the next one, such as 3.5. */
  get created() {
    return this.#created
  }
  /** How many items are created for now, as a long text is not created as a whole. */
  get wanted() {
    return this.#wanted
  }
  get hasFailed() {
    return this.#hasFailed
  }
  get controls() {
    return this.#controls
  }

  /** Call it directly in a tap. */
  start() {
    if (this.#phase !== 'before' || this.#hasFailed) return
    this.#phase = 'playing'
    // from here on, creating goes on while the phone is locked
    this.#letScreenOff?.()
    this.#letScreenOff = null
    this.#plan.onStart?.(this.#position)
    this.#controls = playRound({
      total: this.total,
      first: this.#position,
      sounds: this.#sounds,
      title: this.#plan.title,
      onItem: (index) => {
        this.#position = index
        this.#heard = new Set([...this.#heard, index])
        this.#plan.onItem?.(index)
      },
      onBack: (index) => {
        this.#repeated = new Set([...this.#repeated, index])
        this.#plan.onBack?.(index)
      },
      onPlaying: (isPlaying) => (this.#isPlaying = isPlaying),
      onWaiting: (isWaiting) => (this.#isWaiting = isWaiting),
      onEnd: () => {
        this.#plan.onEnd?.()
        this.close()
      },
    })
  }

  /** To any item, also before the start. */
  goTo(index: number) {
    if (this.#phase !== 'before') return this.#controls?.goTo(index)
    this.#position = index
    this.#sounds.moveTo(index)
  }

  /** Ends it where it is. */
  close() {
    this.#sounds.close()
    this.#rest()
    this.#controls?.stop()
    this.#controls = null
    if (this.#phase === 'playing') this.#phase = 'over'
  }

  #showProgress(created: number, wanted: number) {
    this.#created = created
    this.#wanted = wanted
    const isDone = created === wanted
    if (isDone === this.#isResting) return
    this.#isResting = isDone
    report('round: progress', { created, wanted })
    if (isDone) this.#rest()
    else if (this.#phase === 'before') this.#letScreenOff ??= keepScreenOn()
  }

  /** The model needs much memory and the screen much of the battery. */
  #rest() {
    this.#letScreenOff?.()
    this.#letScreenOff = null
    closeEngine()
  }
}
