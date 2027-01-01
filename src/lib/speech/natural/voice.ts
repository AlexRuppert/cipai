// The natural voice as the rest of the app uses it: reads signs, and creates soon needed ones early.
import { closeEngine, makeSound, startEngine } from './engine'
import { keepSound, readKept } from './kept-sounds'
import { isPlaying, openPlayer, playSounds, stopPlaying } from './player'
import { cutSigns } from './signs'
import { keyOf, Sounds, type SoundRequest } from './sounds'

export interface Speech {
  /** All of it; see `toSpokenSigns`. */
  signs: string
  voice: string
  rate: number
}

const sounds = new Sounds({
  make: makeSound,
  kept: { read: readKept, write: keepSound },
})

const toRequests = ({ signs, voice, rate }: Speech): SoundRequest[] =>
  cutSigns(signs).map((part) => ({ signs: part, voice, speed: rate }))

/**
 * Returns how long it was heard in milliseconds, or null if it was stopped. Fails if there is no
 * sound. Call it directly in a tap.
 */
export function readNatural(
  speech: Speech,
  onStart?: () => void,
): Promise<number | null> {
  openPlayer()
  sounds.forgetWaiting()
  const parts = toRequests(speech).map((request) => sounds.get(request))
  // a later part may fail while an earlier one is heard
  for (const part of parts) part.catch(() => {})
  return playSounds(parts, onStart)
}

/** For something that is played later, one after the other. Those of earlier visits need no model. */
export const makeKeptSound = (request: SoundRequest) => sounds.get(request)

/** A sound of before, without creating it. */
export const findKeptSound = (request: SoundRequest) => readKept(keyOf(request))

/** What is probably read next, in this order. Replaces what was wanted before. */
export function prepareNatural(speeches: Speech[]) {
  // the model starts even if all of it is kept, because more will follow
  if (speeches.length && document.visibilityState === 'visible') startEngine()
  sounds.prepare(speeches.flatMap(toRequests))
}

export function stopNatural() {
  sounds.forgetWaiting()
  stopPlaying()
}

// iOS ends apps in the background that need much memory, unless they play something
if (typeof document !== 'undefined')
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && !isPlaying()) closeEngine()
  })
