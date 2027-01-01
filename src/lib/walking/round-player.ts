// Plays a round while the screen of the iPhone is locked, with the buttons of the headphones and of the locked
// screen. What is heard comes from Web Audio, because more can be added to it while the screen is locked. iOS shows
// the buttons only for a sound element, so one plays something that nobody hears at the same time. About 30 seconds
// after the last sound, iOS stops all scripts, and "play" no longer reaches the app, so a second Web Audio never
// stops, also during a pause. See docs/natural-voice.md.
import { SAMPLE_RATE } from '../speech/natural/model'
import { holdSpeaker, releaseSpeaker } from '../speech/natural/player'
import { describe, report } from '../speech/natural/report'
import { toWav } from '../speech/wav'
import type { RoundSounds, Spoken } from './round-sounds'

/** A forgotten pause would use the battery until it is empty. Afterwards, only opening the app helps. */
const LONGEST_PAUSE_MS = 10 * 60_000
/** Going back so soon after the start of an item means the one before. Hearing a word takes longer. */
const AGAIN_AFTER = 1
const ELEMENT_SECONDS = 60

interface Options {
  total: number
  /** The item that is heard first, from 0. */
  first: number
  sounds: Pick<RoundSounds, 'moveTo' | 'has' | 'get'>
  /** On the locked screen, such as "Word 1 of 10". */
  title: (index: number) => string
  onItem: (index: number) => void
  /** The user went back to it, to hear it again. */
  onBack: (index: number) => void
  /** Also if iOS paused it, such as for a call. */
  onPlaying: (isPlaying: boolean) => void
  /** What comes next is not created yet. */
  onWaiting: (isWaiting: boolean) => void
  /** Heard to its end. */
  onEnd: () => void
}

export interface RoundControls {
  play: () => void
  pause: () => void
  next: () => void
  back: () => void
  /** To any item, without `onBack`. */
  goTo: (index: number) => void
  /** Ends it without `onEnd`. */
  stop: () => void
}

/** Too quiet to hear, but not nothing, in case iOS looks for that. */
const QUIET = Int16Array.from({ length: SAMPLE_RATE }, (_, i) =>
  i % 100 < 50 ? 1 : -1,
)

function toBuffer(context: AudioContext, sound: Int16Array): AudioBuffer {
  const buffer = context.createBuffer(1, sound.length, SAMPLE_RATE)
  const samples = buffer.getChannelData(0)
  sound.forEach((sample, i) => (samples[i] = sample / 32767))
  return buffer
}

/** Until the context is closed. */
function playQuietly(context: AudioContext) {
  const source = context.createBufferSource()
  source.buffer = toBuffer(context, QUIET)
  source.loop = true
  source.connect(context.destination)
  source.start()
}

function createElement() {
  const sound = new Int16Array(ELEMENT_SECONDS * SAMPLE_RATE)
  for (let i = 0; i < ELEMENT_SECONDS; i++) sound.set(QUIET, i * SAMPLE_RATE)
  const url = URL.createObjectURL(
    new Blob([toWav(sound)], { type: 'audio/wav' }),
  )
  const element = new Audio(url)
  element.loop = true
  return { element, free: () => URL.revokeObjectURL(url) }
}

/** Call it directly in a tap, or Safari stays silent. */
export function playRound(options: Options): RoundControls {
  const { total, first, sounds, title } = options
  const { onItem, onBack, onPlaying, onWaiting, onEnd } = options
  holdSpeaker()
  const awake = new AudioContext()
  playQuietly(awake)
  const speech = new AudioContext()
  const { element, free } = createElement()
  const media = navigator.mediaSession
  const note = (event: string, data = {}) =>
    report(`round: ${event}`, {
      ...data,
      isHidden: document.visibilityState === 'hidden',
      speech: speech.state,
      awake: awake.state,
    })

  let index = 0
  let startedAt = 0
  /** Of the item that is heard. */
  let sources: AudioScheduledSourceNode[] = []
  /** Changes with each jump, so that what was asked for before is forgotten. */
  let turn = 0
  /** The item that plays has begun. */
  let isHeard = false
  let isPaused = false
  let isOver = false
  let restTimer: ReturnType<typeof setTimeout> | undefined

  function silence() {
    for (const source of sources) {
      source.onended = null
      source.stop()
    }
    sources = []
  }

  async function goTo(next: number) {
    const mine = ++turn
    silence()
    index = next
    // while it waits, this counts as its start
    startedAt = speech.currentTime
    media.metadata = new MediaMetadata({ title: title(index), artist: 'Cipai' })
    onItem(index)
    isHeard = false
    sounds.moveTo(index)
    note('item', { index })
    // where the next part begins, on the clock of Web Audio
    let at = 0
    for (let part = 0; ; part++) {
      if (!sounds.has(index, part)) {
        // it matters only if the part before and its silence are over by then
        onWaiting(part === 0)
        note('waits', { index, part })
      }
      const spoken = await sounds.get(index, part)
      if (mine !== turn || isOver) return
      onWaiting(false)
      at = Math.max(at, speech.currentTime + 0.05)
      if (part === 0) startedAt = at
      isHeard = true
      if (!spoken) return endAt(at)
      at = say(spoken, at)
    }
  }

  /** Returns when its silence is over. */
  function say(spoken: Spoken[], start: number): number {
    let at = start
    for (const { sound, pause } of spoken) {
      const source = speech.createBufferSource()
      source.buffer = toBuffer(speech, sound)
      source.connect(speech.destination)
      source.start(at)
      sources.push(source)
      at += source.buffer.duration + pause
    }
    return at
  }

  /** Not a timer, which iOS delays while the screen is locked. This also waits during a pause. */
  function endAt(at: number) {
    const end = speech.createConstantSource()
    end.offset.value = 0
    end.connect(speech.destination)
    end.onended = next
    end.start()
    end.stop(at)
    sources.push(end)
  }

  function showState() {
    media.playbackState = isPaused ? 'paused' : 'playing'
    onPlaying(!isPaused)
  }
  function play() {
    clearTimeout(restTimer)
    isPaused = false
    // a call or the longest pause may have stopped them; Safari may never answer
    for (const context of [awake, speech])
      if (context.state !== 'running')
        context
          .resume()
          .catch((error: unknown) =>
            note('context does not play', { error: describe(error) }),
          )
    element.play().catch((error: unknown) => {
      // pausing right after the start is no problem
      if (!isOver) note('element does not play', { error: describe(error) })
    })
    note('play')
    showState()
  }
  function pause() {
    if (isPaused || isOver) return
    isPaused = true
    element.pause()
    void speech.suspend()
    note('pause')
    showState()
    clearTimeout(restTimer)
    restTimer = setTimeout(() => void awake.suspend(), LONGEST_PAUSE_MS)
  }
  function next() {
    if (isOver) return
    if (index + 1 < total) return void goTo(index + 1)
    stop()
    onEnd()
  }
  function back() {
    const isStart = speech.currentTime - startedAt < AGAIN_AFTER
    const again = Math.max(0, isStart ? index - 1 : index)
    // what was not heard yet cannot be hard
    if (isHeard || again < index) onBack(again)
    void goTo(again)
  }
  /** A jump also ends a pause. */
  const jump = (to: () => void) => () => {
    to()
    if (!isOver && isPaused) play()
  }

  const buttons = {
    play,
    pause,
    nexttrack: jump(next),
    previoustrack: jump(back),
  }
  const names = Object.keys(buttons) as (keyof typeof buttons)[]
  for (const name of names)
    media.setActionHandler(name, () => {
      note(`button ${name}`)
      buttons[name]()
    })
  // by iOS, such as for a call
  element.addEventListener('pause', pause)
  const noteVisible = () => note('visible')
  document.addEventListener('visibilitychange', noteVisible)

  function stop() {
    if (isOver) return
    note('stop')
    isOver = true
    turn++
    clearTimeout(restTimer)
    silence()
    element.pause()
    free()
    void awake.close()
    void speech.close()
    releaseSpeaker()
    document.removeEventListener('visibilitychange', noteVisible)
    for (const name of names) media.setActionHandler(name, null)
    media.metadata = null
    media.playbackState = 'none'
  }

  play()
  void goTo(first)
  return {
    play,
    pause,
    next: buttons.nexttrack,
    back: buttons.previoustrack,
    goTo: (index) => jump(() => void goTo(index))(),
    stop,
  }
}
