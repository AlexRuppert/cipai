import { SAMPLE_RATE } from '@/lib/tones/pitch'

export interface Voice {
  /** Of height 1. */
  lowest: number
  /** Semitones between two heights. */
  step: number
}
export const MAN: Voice = { lowest: 95, step: 2.6 }
export const WOMAN: Voice = { lowest: 170, step: 3 }

/** Always the same noise, so that a failure can be repeated. */
function seeded(seed = 1) {
  return () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
}

interface Syllable {
  /** From 1 to 5, spread evenly over the syllable. */
  heights: number[]
  seconds?: number
}

/** As textbooks draw the tones, unlike what the check compares with. */
const TEXTBOOK: Record<string, number[]> = {
  1: [5, 5],
  2: [3, 5],
  3: [2, 1, 1],
  4: [5, 1],
}
const NEUTRAL: Record<string, number> = { 1: 2, 2: 3, 3: 4, 4: 1 }

/** The syllables of a sound such as "2-3". */
export function syllablesOf(sound: string): Syllable[] {
  const tones = sound.split('-')
  return tones.map((tone) =>
    tone === '5'
      ? {
          heights: [NEUTRAL[tones[0]!]!, NEUTRAL[tones[0]!]! - 0.5],
          seconds: 0.14,
        }
      : { heights: TEXTBOOK[tone]! },
  )
}

/** A voice with overtones, a slight wobble and a noisy room, for tests without a microphone. */
export function speak(
  syllables: Syllable[],
  { lowest, step }: Voice = WOMAN,
  { pause = 0.07, silence = 0.3, noise = 0.003 } = {},
): Float32Array {
  const random = seeded()
  const samples: number[] = []
  const addSilence = (seconds: number) => {
    for (let i = 0; i < seconds * SAMPLE_RATE; i++) samples.push(0)
  }
  addSilence(silence)
  let phase = 0
  syllables.forEach(({ heights, seconds = 0.26 }, index) => {
    if (index) addSilence(pause)
    const length = Math.round(seconds * SAMPLE_RATE)
    for (let i = 0; i < length; i++) {
      const place = (i / length) * (heights.length - 1)
      const from = Math.floor(place)
      const height =
        heights[from]! + (heights[from + 1]! - heights[from]!) * (place - from)
      const wobble = 0.15 * Math.sin((i / SAMPLE_RATE) * 2 * Math.PI * 5)
      const hz = lowest * 2 ** (((height - 1) * step + wobble) / 12)
      phase += (2 * Math.PI * hz) / SAMPLE_RATE
      const loudness =
        0.25 * Math.sin((Math.PI * (i + 1)) / (length + 1)) ** 0.4
      let sum = 0
      for (let n = 1; n <= 6; n++) sum += Math.sin(n * phase) / n
      samples.push(loudness * sum * 0.6)
    }
  })
  addSilence(silence)
  return Float32Array.from(samples, (s) => s + (random() - 0.5) * 2 * noise)
}
