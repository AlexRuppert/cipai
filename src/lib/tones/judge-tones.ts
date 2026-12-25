import { MARGINS, type Strictness } from './strictness'
import { median, voicedRuns, type Frame } from './pitch'
import type { Tone } from './tones'
import { PAIRS, SINGLES, toSound, type Sound } from './training'

/** How a speaker usually sounds, in semitones. */
export interface VoiceRange {
  low: number
  high: number
  /** How many recordings it comes from. */
  takes: number
}

export interface Judgment {
  /** `unclear` if the recording is no use or two answers fit about equally well. */
  verdict: 'right' | 'wrong' | 'unclear'
  /** The tones that fit best, or null if nothing was understood. */
  heard: Tone[] | null
  /** For each syllable the melody that was spoken, in heights from about 1 to 5. */
  curves: number[][]
  /** The same for the expected tones, as they were compared. */
  target: number[][]
}

const NOTHING: Judgment = {
  verdict: 'unclear',
  heard: null,
  curves: [],
  target: [],
}

/**
 * What decides how recordings are compared; how strict the verdict is, is in `MARGINS`. Found with 276 words, each from three
 * synthetic voices: 9 of 10 were right and 1 of 20 wrong. Adjust them here if real voices are judged wrongly.
 */
const LIMITS = {
  /** In frames. A shorter syllable has no melody. */
  shortestSyllable: 5,
  /** If even the best tones fit worse than this, it was no word of this length. */
  unknown: 4.5,
  /** Semitones between two of the five heights. */
  steps: [2, 2.8, 3.8],
  /** How much the usual pitch of the speaker counts, compared with the shape. */
  usualPitch: 0.35,
  /** Fewer recordings say nothing about what is usual. */
  leastTakes: 5,
}

/**
 * The heights in the course of a syllable. The first of each is the middle of what the voices
 * spoke, the others are what textbooks teach and people do in careful speech, such as a third
 * tone that rises at the end. The second syllable is lower: every sentence sinks.
 */
const SHAPES: Record<'only' | 'first' | 'last', Record<Tone, number[][]>> = {
  only: {
    1: [
      [3.8, 3.7, 3.7, 3.7],
      [4.5, 4.5, 4.5, 4.5],
    ],
    2: [
      [3.1, 2, 2, 3.2],
      [2.5, 2.8, 3.4, 4.5],
    ],
    3: [
      [3.5, 2.6, 1.8, 1.4],
      [2.4, 1.2, 1.2, 2.8],
      [1.8, 1.4, 1.2, 1.2],
    ],
    4: [
      [4.1, 3.4, 1.9, 1.3],
      [5, 4.4, 3, 1.5],
    ],
    5: [],
  },
  first: {
    1: [[4.5, 4.5, 4.5, 4.4]],
    2: [
      [3, 2.9, 3.5, 4.1],
      [2.6, 3, 3.8, 4.6],
    ],
    3: [
      [3.4, 2.9, 2.5, 2.4],
      [2, 1.6, 1.4, 1.4],
    ],
    4: [
      [4.9, 4.5, 3.3, 2.6],
      [5, 4.2, 2.8, 1.5],
    ],
    5: [],
  },
  last: {
    1: [
      [3.8, 3.7, 3.7, 3.7],
      [4.5, 4.5, 4.5, 4.4],
    ],
    2: [
      [2, 1.6, 1.9, 2.7],
      [2.3, 2.5, 3.3, 4.3],
    ],
    3: [
      [2, 1.4, 0.9, 0.4],
      [2, 1.1, 1.1, 2.6],
    ],
    4: [
      [3.5, 3, 1.6, 1.2],
      [4.7, 4.2, 2.8, 1.4],
    ],
    5: [],
  },
}
/** A neutral tone gets its height from the tone before. */
const NEUTRAL_SHAPES: Record<Tone, number[][]> = {
  1: [
    [1.9, 1.5, 1.2, 0.9],
    [2.8, 2.5, 2.2, 1.9],
  ],
  2: [
    [2, 1.7, 1.4, 1.4],
    [3.3, 3, 2.7, 2.4],
  ],
  3: [
    [1.8, 1.7, 1.5, 1.4],
    [3, 3, 2.9, 2.8],
  ],
  4: [
    [1.7, 1.6, 1.3, 1.1],
    [1.2, 1.1, 1, 1],
  ],
  5: [],
}

const POINTS = 9
const at = (shape: number[], share: number) => {
  const place = share * (shape.length - 1)
  const i = Math.min(shape.length - 2, Math.floor(place))
  return shape[i]! + (shape[i + 1]! - shape[i]!) * (place - i)
}
const SHARES = Array.from({ length: POINTS }, (_, i) => i / (POINTS - 1))
const fine = (shape: number[]) => SHARES.map((share) => at(shape, share))
/** The voice needs a moment to get to a tone, and fades at the end. */
const WEIGHTS = SHARES.map((_, i) =>
  i === 0 ? 0.4 : i === POINTS - 1 ? 0.6 : 1,
)

interface Model {
  sound: Sound
  /** One for each syllable. */
  shapes: number[][]
}
const tonesOf = (sound: Sound) => sound.split('-').map(Number) as Tone[]

const SINGLE_MODELS: Model[] = SINGLES.flatMap((sound) =>
  SHAPES.only[tonesOf(sound)[0]!].map((shape) => ({
    sound,
    shapes: [fine(shape)],
  })),
)
const PAIR_MODELS: Model[] = PAIRS.flatMap((sound) => {
  const [first, second] = tonesOf(sound) as [Tone, Tone]
  const last = second === 5 ? NEUTRAL_SHAPES[first] : SHAPES.last[second]
  return SHAPES.first[first].flatMap((a) =>
    last.map((b) => ({ sound, shapes: [fine(a), fine(b)] })),
  )
})

/** How well each answer fits the recording. Empty if too little was spoken. */
export function scoreTones(
  frames: Frame[],
  isPair: boolean,
  usual: VoiceRange | null = null,
): Map<Sound, Score> {
  const scores = new Map<Sound, Score>()
  const known = usual && usual.takes >= LIMITS.leastTakes ? usual : null
  for (const { parts, cost: splitCost } of splits(frames, isPair)) {
    for (const { sound, shapes } of isPair ? PAIR_MODELS : SINGLE_MODELS) {
      const found = fit(parts, shapes, known)
      const cost = found.cost + splitCost
      if (cost < (scores.get(sound)?.cost ?? Infinity))
        scores.set(sound, { ...found, cost, parts, shapes })
    }
  }
  return scores
}

/** Whether the tones that were spoken are the expected ones. */
export function judgeTones(
  frames: Frame[],
  expected: Tone[],
  usual: VoiceRange | null = null,
  strictness: Strictness = 'normal',
): Judgment {
  const scores = scoreTones(frames, expected.length === 2, usual)
  return judgeScores(scores, expected, strictness)
}

export function judgeScores(
  scores: Map<Sound, Score>,
  expected: Tone[],
  strictness: Strictness = 'normal',
): Judgment {
  // hardly different from a low or falling tone, so it is only heard where it belongs
  const isNeutral = expected[1] === 5
  const [best] = [...scores]
    .filter(([sound]) => isNeutral || !sound.endsWith('5'))
    .toSorted((a, b) => a[1].cost - b[1].cost)
  const own = scores.get(toSound(expected))
  if (!best || !own) return NOTHING

  const margins = MARGINS[strictness]
  const worse = own.cost - best[1].cost
  const verdict =
    best[1].cost > LIMITS.unknown
      ? 'unclear'
      : worse <= (isNeutral ? margins.rightNeutral : margins.right)
        ? 'right'
        : worse < margins.wrong
          ? 'unclear'
          : 'wrong'
  const { parts, middle, step, shapes } = own
  return {
    verdict,
    heard: verdict === 'right' ? expected : tonesOf(best[0]),
    curves: parts.map((part) => part.map((p) => (p - middle) / step + 3)),
    target: shapes,
  }
}

type Score = Fit & Pick<Model, 'shapes'> & { parts: number[][] }

interface Fit {
  /** Mean distance in semitones. */
  cost: number
  /** The pitch of height 3. */
  middle: number
  step: number
}

/** Moves and stretches the shapes to the voice, but not both syllables apart from each other. */
function fit(
  parts: number[][],
  shapes: number[][],
  usual: VoiceRange | null,
): Fit {
  let best: Fit = { cost: Infinity, middle: 0, step: 1 }
  const total = parts.length * WEIGHTS.reduce((sum, w) => sum + w, 0)
  const pull = usual ? LIMITS.usualPitch : 0
  const usualMiddle = usual ? (usual.low + usual.high) / 2 : 0
  for (const step of LIMITS.steps) {
    let sum = 0
    const each = (visit: (rest: number, weight: number) => void) =>
      parts.forEach((part, s) =>
        part.forEach((p, i) =>
          visit(p - (shapes[s]![i]! - 3) * step, WEIGHTS[i]!),
        ),
      )
    each((rest, weight) => (sum += rest * weight))
    const middle = (sum / total + pull * usualMiddle) / (1 + pull)
    let squares = 0
    each((rest, weight) => (squares += weight * (rest - middle) ** 2))
    const cost = Math.sqrt(
      squares / total + (usual ? pull * (middle - usualMiddle) ** 2 : 0),
    )
    if (cost < best.cost) best = { cost, middle, step }
  }
  return best
}

/** Every way to divide the recording into syllables, with what speaks against it. */
function splits(
  frames: Frame[],
  isPair: boolean,
): { parts: number[][]; cost: number }[] {
  const voiced = frames.flatMap(({ pitch }, i) => (pitch === null ? [] : [i]))
  const melody = (from: number, end: number) =>
    resample(frames, voiced.slice(from, end))
  if (voiced.length < LIMITS.shortestSyllable) return []
  if (!isPair) return [{ parts: [melody(0, voiced.length)], cost: 0 }]

  const loudest = median(voiced.map((i) => frames[i]!.loudness))
  const starts = new Set(voicedRuns(frames).map(([from]) => from))
  const least = LIMITS.shortestSyllable
  const found = []
  for (let i = least; i <= voiced.length - least; i++) {
    const share = i / voiced.length
    const pause = voiced[i]! - voiced[i - 1]! - 1
    // syllables are about equally long, and quieter or silent in between
    const dip = starts.has(voiced[i]!)
      ? -Math.min(1, pause / 8)
      : Math.min(1, frames[voiced[i]!]!.loudness / loudest)
    found.push({
      parts: [melody(0, i), melody(i, voiced.length)],
      cost: 4 * Math.max(0, Math.abs(share - 0.5) - 0.15) + 0.6 * dip,
    })
  }
  return found
}

function resample(frames: Frame[], voiced: number[]): number[] {
  const first = voiced[0]!
  const length = voiced.at(-1)! - first
  let next = 0
  return SHARES.map((share) => {
    const place = first + share * length
    while (next < voiced.length - 1 && voiced[next]! < place) next++
    const after = voiced[next]!
    const before = voiced[Math.max(0, next - 1)]!
    const a = frames[before]!.pitch!
    const b = frames[after]!.pitch!
    return after === before
      ? b
      : a + ((b - a) * (place - before)) / (after - before)
  })
}

/** From then on, new recordings replace the old ones slowly. */
const REMEMBERED_TAKES = 20

/** The usual range after another recording. */
export function learnRange(
  usual: VoiceRange | null,
  frames: Frame[],
): VoiceRange | null {
  const pitches = frames
    .flatMap(({ pitch }) => (pitch === null ? [] : [pitch]))
    .toSorted((a, b) => a - b)
  if (pitches.length < LIMITS.shortestSyllable) return usual
  const low = pitches[Math.floor(pitches.length * 0.1)]!
  const high = pitches[Math.floor(pitches.length * 0.9)]!
  if (!usual) return { low, high, takes: 1 }
  const takes = Math.min(usual.takes + 1, REMEMBERED_TAKES)
  return {
    low: usual.low + (low - usual.low) / takes,
    high: usual.high + (high - usual.high) / takes,
    takes,
  }
}
