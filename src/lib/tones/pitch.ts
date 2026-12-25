/** What `trackPitch` expects: enough for a voice, and quick to analyze. */
export const SAMPLE_RATE = 16_000
/** Seconds between two frames. */
export const FRAME = 0.01
const MIN_HZ = 65
const MAX_HZ = 500
/** Samples compared at least, 10 ms: longer windows lose the fast fall of a fourth tone. */
const MIN_WINDOW = 160
/** Quieter than this is silence, also if nothing louder was recorded. */
const SILENCE = 0.004
/** Compared with the loudest frame. */
const QUIET = 0.03

/**
 * What speaks against a path through the candidates, as in Praat (Boersma, 1993): a frame that
 * repeats itself badly, a frame without a voice, starting or ending the voice, and jumps.
 */
const COST = { unvoiced: 0.5, change: 0.15, perSemitone: 0.03, perOctave: 0.05 }

export interface Frame {
  /** In semitones above 55 Hz, or null without a clear voice. */
  pitch: number | null
  /** 0 to about 1. */
  loudness: number
}

interface Candidate {
  pitch: number | null
  cost: number
}

const NO_VOICE: Candidate = { pitch: null, cost: COST.unvoiced }

export const toSemitones = (hz: number) => 12 * Math.log2(hz / 55)

export const median = (values: number[]) =>
  values.toSorted((a, b) => a - b)[values.length >> 1]!

const pitchesOf = (frames: Frame[]) =>
  frames.flatMap(({ pitch }) => (pitch === null ? [] : [pitch]))

/** The melody of a recording, with one frame for every `FRAME` seconds. */
export function trackPitch(recording: Float32Array): Frame[] {
  const samples = soften(soften(recording))
  const step = SAMPLE_RATE * FRAME
  const margin = Math.ceil(SAMPLE_RATE / MIN_HZ) + MIN_WINDOW
  const middles: number[] = []
  for (let at = margin; at + margin < samples.length; at += step)
    middles.push(at)

  const loudness = middles.map((at) => loudnessAt(samples, at))
  const loudest = loudness.reduce((most, value) => Math.max(most, value), 0)
  const least = Math.max(SILENCE, loudest * QUIET)
  const candidates = middles.map((at, i) =>
    loudness[i]! < least ? [NO_VOICE] : candidatesAt(samples, at),
  )
  const frames = bestPath(candidates).map((pitch, i): Frame => ({
    pitch,
    loudness: loudness[i]!,
  }))
  return smooth(dropShort(frames))
}

/**
 * Takes out what is far above the pitch: while the voice falls quickly, only the lowest
 * overtones still look alike from one period to the next. It also makes hissing sounds quiet.
 */
function soften(samples: Float32Array): Float32Array {
  const width = 10
  const result = new Float32Array(samples.length)
  let sum = 0
  for (let i = 0; i < samples.length; i++) {
    sum += samples[i]! - (samples[i - width] ?? 0)
    result[i] = sum / width
  }
  return result
}

function loudnessAt(samples: Float32Array, middle: number) {
  const half = 200
  let sum = 0
  for (let i = middle - half; i < middle + half; i++) sum += samples[i]! ** 2
  return Math.sqrt(sum / (2 * half))
}

/** The delays after which the signal around the middle repeats itself, the best ones first. */
function candidatesAt(samples: Float32Array, middle: number): Candidate[] {
  const minLag = Math.floor(SAMPLE_RATE / MAX_HZ)
  const maxLag = Math.ceil(SAMPLE_RATE / MIN_HZ)
  const likeness = new Float32Array(maxLag + 2)
  for (let lag = minLag - 1; lag <= maxLag + 1; lag++) {
    const window = Math.max(MIN_WINDOW, lag)
    const start = middle - ((window + lag) >> 1)
    let product = 0
    let energy = 1e-9
    for (let i = start; i < start + window; i++) {
      const a = samples[i]!
      const b = samples[i + lag]!
      product += a * b
      energy += a * a + b * b
    }
    likeness[lag] = (2 * product) / energy
  }
  const found: Candidate[] = []
  for (let lag = minLag; lag <= maxLag; lag++) {
    const [before, here, after] = likeness.subarray(
      lag - 1,
      lag + 2,
    ) as unknown as [number, number, number]
    if (here < 0.3 || here < before || here <= after) continue
    const bend = 2 * here - before - after
    const exact = lag + (bend > 0 ? (after - before) / (2 * bend) : 0)
    found.push({
      pitch: toSemitones(SAMPLE_RATE / exact),
      // twice the period fits as well, so the shorter one is preferred
      cost: 1 - here + COST.perOctave * Math.log2(exact / minLag),
    })
  }
  return [NO_VOICE, ...found.toSorted((a, b) => a.cost - b.cost).slice(0, 6)]
}

/** The cheapest way through the candidates of all frames (Viterbi). */
function bestPath(frames: Candidate[][]): (number | null)[] {
  let totals = [0]
  let previous: Candidate[] = [NO_VOICE]
  const origins = frames.map((candidates) => {
    const steps = candidates.map((candidate) => {
      let from = 0
      let total = Infinity
      previous.forEach((before, i) => {
        const sum = totals[i]! + costOfStep(before, candidate)
        if (sum < total) [from, total] = [i, sum]
      })
      return { from, total: total + candidate.cost }
    })
    totals = steps.map(({ total }) => total)
    previous = candidates
    return steps.map(({ from }) => from)
  })
  let at = totals.indexOf(Math.min(...totals))
  const path: (number | null)[] = []
  for (let i = frames.length - 1; i >= 0; i--) {
    path.unshift(frames[i]![at]!.pitch)
    at = origins[i]![at]!
  }
  return path
}

function costOfStep(before: Candidate, after: Candidate): number {
  if (before.pitch === null || after.pitch === null)
    return before.pitch === after.pitch ? 0 : COST.change
  return COST.perSemitone * Math.abs(after.pitch - before.pitch)
}

/** Runs of frames with a voice, as [first, end). */
export function voicedRuns(frames: Frame[]): [number, number][] {
  const runs: [number, number][] = []
  frames.forEach(({ pitch }, i) => {
    if (pitch === null) return
    if (i > 0 && frames[i - 1]!.pitch !== null) runs.at(-1)![1] = i + 1
    else runs.push([i, i + 1])
  })
  return runs
}

/** Clicks and breath can look like a voice for a moment. */
function dropShort(frames: Frame[], least = 4): Frame[] {
  const result = [...frames]
  for (const [from, end] of voicedRuns(frames))
    if (end - from < least)
      for (let i = from; i < end; i++)
        result[i] = { ...frames[i]!, pitch: null }
  return result
}

/** The middle one of five neighbors. */
const smooth = (frames: Frame[]): Frame[] =>
  frames.map((frame, i) =>
    frame.pitch === null
      ? frame
      : {
          ...frame,
          pitch: median(pitchesOf(frames.slice(Math.max(0, i - 2), i + 3))),
        },
  )
