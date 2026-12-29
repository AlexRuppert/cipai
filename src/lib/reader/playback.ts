import { hasHanzi } from '@/lib/grammar/grammar'
import type { TextSentence } from './helped-text'
import type { AfterSentence } from './saved-text'
import type { Range } from './sentences'

/** A part that is heard at once. A listener remembers about this many Hanzi. */
const GOOD_LENGTH = 4
const MAX_LENGTH = 8

const PAUSE_MARK = /[，,、：:；;。！？!?…—]/
const HAS_WORDS = /[\p{L}\p{N}]/u
/** A new part starts well before these, and not after them. */
const STARTS = new Set(
  '在 把 被 跟 和 从 对 给 向 往 比 因为 所以 但是 可是 不过 如果 就 才 然后 而且 或者 还是 虽然 为了 到'.split(
    ' ',
  ),
)
/** They belong to what is before them. */
const ENDS = new Set(
  '了 的 着 过 吗 呢 吧 啊 地 得 们 上 里 下 中 外'.split(' '),
)

const lengthOf = (text: string) => text.match(/[\p{L}\p{N}]/gu)?.length ?? 0

/** A word or a part of AI, with the punctuation after it. */
function toUnits(sentence: TextSentence, words: string[]): string[] {
  const units: string[] = []
  const parts = sentence.explanation?.parts
  let pieces = words
  if (parts) {
    // what AI left out stays between its parts
    pieces = []
    let end = 0
    for (const { text } of parts) {
      const from = sentence.text.indexOf(text, end)
      if (from < 0) continue
      pieces.push(sentence.text.slice(end, from), text)
      end = from + text.length
    }
    pieces.push(sentence.text.slice(end))
  }
  let before = ''
  for (const piece of pieces) {
    if (!piece) continue
    const isWord = HAS_WORDS.test(piece)
    if (!isWord && units.length) {
      // an opening quote belongs to what follows
      const opening = piece.match(/[“‘「『（(《〈【[]+$/)?.[0] ?? ''
      units[units.length - 1] += piece.slice(0, piece.length - opening.length)
      before += opening
    } else if (isWord) {
      units.push(before + piece)
      before = ''
    } else before += piece
  }
  if (before && units.length) units[units.length - 1] += before
  return units
}

/** Cuts a sentence into parts that are easy to repeat, as ranges of the text. */
export function partsOf(sentence: TextSentence, words: string[]): Range[] {
  const groups: string[] = []
  for (const unit of toUnits(sentence, words)) {
    const last = groups.at(-1)
    const length = lengthOf(last ?? '')
    const isTogether =
      last !== undefined &&
      !PAUSE_MARK.test(last.at(-1) ?? '') &&
      (ENDS.has(unit.replace(/[^\p{L}]+$/u, '')) ||
        length + lengthOf(unit) <= GOOD_LENGTH ||
        (length + lengthOf(unit) <= MAX_LENGTH &&
          !STARTS.has(unit) &&
          // a short word left over is not worth a part of its own
          (length < GOOD_LENGTH ||
            STARTS.has(last) ||
            (PAUSE_MARK.test(unit.at(-1) ?? '') && lengthOf(unit) <= 2))))
    if (isTogether) groups[groups.length - 1] += unit
    else groups.push(unit)
  }
  let end = sentence.range[0]
  return groups.map((group): Range => {
    const from = end
    end += group.length
    return [from, end]
  })
}

export interface PlaybackOptions {
  slow: boolean
  afterSentence: AfterSentence
  /** Each part with time to repeat it, and then the whole sentence. */
  parts: boolean
}

/** Time to say it, or to think about it first and then say it. */
type Pause = 'none' | 'short' | 'say' | 'think'

export interface Step {
  range: Range
  /** What follows it. */
  pause: Pause
}

const PAUSES: Record<AfterSentence, Pause> = {
  go: 'short',
  wait: 'say',
  stop: 'none',
  repeat: 'think',
}

/** What is heard for one sentence. */
export function stepsFor(
  sentence: TextSentence,
  words: string[],
  { afterSentence, parts }: PlaybackOptions,
): Step[] {
  const whole = { range: sentence.range, pause: PAUSES[afterSentence] }
  const cut = parts ? partsOf(sentence, words) : []
  return cut.length > 1
    ? [...cut.map((range) => ({ range, pause: 'say' as const })), whole]
    : // a short sentence is a part itself
      [parts && afterSentence === 'go' ? { ...whole, pause: 'say' } : whole]
}

/** The next sentence to be heard in this direction; undefined at the end. */
export function nextSpoken(
  sentences: Pick<TextSentence, 'text'>[],
  from: number,
  by: 1 | -1,
): number | undefined {
  for (let i = from + by; i >= 0 && i < sentences.length; i += by)
    if (hasHanzi(sentences[i]!.text)) return i
  return undefined
}

/** In milliseconds; as long as it took to say, and a moment to begin. */
export function pauseAfter(pause: Pause, spokenMs: number): number {
  if (pause === 'none') return 0
  if (pause === 'short') return 250
  return pause === 'say' ? 700 + spokenMs : 1000 + 1.5 * spokenMs
}
export const SLOW_RATE = 0.6
