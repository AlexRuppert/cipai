// Sounds of earlier visits, so that hearing a text again needs neither the model nor time.
import { SOUNDS_NAME } from './model'
import type { Sound } from './sounds'

/** About 90 MB. A round for walking has up to 120. */
const MAX_KEPT = 600
/** Cleaning up looks at all of them, so it is not done each time. */
const CLEAN_EVERY = 20

const urlOf = (key: string) => `/natural-sound/${encodeURIComponent(key)}`

export async function readKept(key: string): Promise<Sound | undefined> {
  try {
    if (!(await caches.has(SOUNDS_NAME))) return undefined
    const cache = await caches.open(SOUNDS_NAME)
    const kept = await cache.match(urlOf(key))
    return kept && new Int16Array(await kept.arrayBuffer())
  } catch {
    return undefined
  }
}

let written = 0

export async function keepSound(key: string, sound: Sound) {
  try {
    const cache = await caches.open(SOUNDS_NAME)
    await cache.put(urlOf(key), new Response(sound))
    if (written++ % CLEAN_EVERY) return
    // the oldest come first
    const all = await cache.keys()
    for (const old of all.slice(0, Math.max(0, all.length - MAX_KEPT)))
      await cache.delete(old)
  } catch (error) {
    // without room, it is created again the next time
    console.warn('A sound could not be kept', error)
  }
}

export const deleteKept = () => caches.delete(SOUNDS_NAME)
