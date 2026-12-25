import type { RecognitionAttemptResult } from '../speech/speech-recognition'
import {
  judgeTones,
  learnRange,
  type Judgment,
  type VoiceRange,
} from './judge-tones'
import { trackPitch } from './pitch'
import type { Strictness } from './strictness'
import type { Tone } from './tones'

/** What came out of saying a word once. */
export type Take =
  | { method: 'pitch'; judgment: Judgment; samples: Float32Array }
  | { method: 'recognition'; attempt: RecognitionAttemptResult | null }

/** Null if the take was not clear enough to count. */
export function isRightTake(take: Take): boolean | null {
  if (take.method === 'pitch')
    return take.judgment.verdict === 'unclear'
      ? null
      : take.judgment.verdict === 'right'
  return take.attempt?.transcript ? take.attempt.isFullMatch : null
}

/** Judges a recording by what is usual so far, and learns from it if it was clear. */
export function judgeRecording(
  samples: Float32Array,
  expected: Tone[],
  usual: VoiceRange | null,
  strictness?: Strictness,
): { judgment: Judgment; range: VoiceRange | null } {
  const frames = trackPitch(samples)
  const judgment = judgeTones(frames, expected, usual, strictness)
  return {
    judgment,
    range: judgment.verdict === 'unclear' ? usual : learnRange(usual, frames),
  }
}
