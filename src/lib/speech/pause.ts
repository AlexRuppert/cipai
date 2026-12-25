/** Louder than this is a voice, from 0 to 1. */
const VOICE = 0.015
/** Compared with the loudest moment, as rooms are never silent. */
const QUIET = 0.15
/** Longer than the silence inside of a word, such as before "k". */
const PAUSE_MS = 700

/** Call it with the loudness again and again: it is true once somebody has spoken and stopped. */
export function createPauseDetector() {
  let loudest = 0
  let lastSpoken: number | null = null
  return (loudness: number, now: number): boolean => {
    loudest = Math.max(loudest, loudness)
    if (loudness > Math.max(VOICE, loudest * QUIET)) lastSpoken = now
    return lastSpoken !== null && now - lastSpoken >= PAUSE_MS
  }
}
