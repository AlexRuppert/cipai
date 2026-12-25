import { MAN, speak, syllablesOf, WOMAN } from '@/test/voice'
import { describe, expect, test } from 'bun:test'
import { judgeTones, learnRange, type VoiceRange } from './judge-tones'
import { Strictnesses } from './strictness'
import { FRAME, toSemitones, trackPitch } from './pitch'
import { isRightTake, judgeRecording } from './takes'
import type { Tone } from './tones'
import { PAIRS, SINGLES } from './training'

const tonesOf = (sound: string) => sound.split('-').map(Number) as Tone[]
const VOICES = { MAN, WOMAN }

test('measures the pitch of low and high voices, and nothing in silence', () => {
  for (const { lowest, step } of Object.values(VOICES)) {
    const frames = trackPitch(
      speak([{ heights: [1, 1], seconds: 0.4 }], { lowest, step }),
    )
    const pitches = frames.flatMap(({ pitch }) => pitch ?? [])
    expect(pitches.length * FRAME).toBeWithin(0.35, 0.45)
    for (const pitch of pitches)
      expect(Math.abs(pitch - toSemitones(lowest))).toBeLessThan(0.5)
  }
  const silence = trackPitch(speak([], WOMAN))
  expect(silence.every(({ pitch }) => pitch === null)).toBeTrue()
})

describe.each(Object.entries(VOICES))('a %s', (_, voice) => {
  const spoken = new Map(
    [...SINGLES, ...PAIRS].map((sound) => [
      sound,
      trackPitch(speak(syllablesOf(sound), voice)),
    ]),
  )
  let usual: VoiceRange | null = null
  for (const frames of spoken.values()) usual = learnRange(usual, frames)

  test('is right with every tone and pair', () => {
    const wrong = [...spoken].filter(
      ([sound, frames]) =>
        judgeTones(frames, tonesOf(sound), usual).verdict !== 'right',
    )
    expect(wrong.map(([sound]) => sound)).toEqual([])
  })

  test('is wrong with clearly different tones', () => {
    const mistakes = [
      ['1', '4'],
      ['4', '1'],
      ['4', '2'],
      ['2', '4'],
      ['3', '1'],
      ['1-1', '4-4'],
      ['1-4', '1-1'],
      ['4-1', '2-1'],
      ['2-4', '4-4'],
      ['3-1', '1-3'],
      ['1-3', '3-1'],
      ['4-2', '4-4'],
    ] as const
    for (const [said, expected] of mistakes) {
      const { verdict } = judgeTones(
        spoken.get(said)!,
        tonesOf(expected),
        usual,
      )
      expect(`${said} for ${expected}: ${verdict}`).toEndWith('wrong')
    }
  })
})

test('stricter levels accept less, but every level tells clear cases apart', () => {
  const spoken = new Map(
    ['2-4', '1-4', '1-2'].map((said) => [
      said,
      trackPitch(speak(syllablesOf(said))),
    ]),
  )
  const accepted = Strictnesses.map((strictness) => {
    const isRight = (said: string, expected: string) =>
      judgeTones(spoken.get(said)!, tonesOf(expected), null, strictness)
        .verdict === 'right'
    expect(isRight('2-4', '2-4')).toBeTrue()
    expect(isRight('1-4', '4-1')).toBeFalse()
    return PAIRS.filter((expected) => isRight('1-2', expected)).length
  })
  expect(accepted).toEqual(accepted.toSorted((a, b) => b - a))
  expect(accepted[0]).toBeGreaterThan(accepted.at(-1)!)
})

test('a third tone may rise at the end or not', () => {
  for (const heights of [
    [2, 1, 1],
    [2, 1, 3],
  ])
    expect(judgeTones(trackPitch(speak([{ heights }])), [3]).verdict).toBe(
      'right',
    )
})

test('silence, noise and half a syllable are unclear and teach nothing', () => {
  const usual = { low: 10, high: 20, takes: 9 }
  const noise = speak([], WOMAN, { silence: 0.5, noise: 0.3 })
  const short = speak([{ heights: [5, 5], seconds: 0.04 }])
  for (const samples of [new Float32Array(), speak([]), noise, short]) {
    const { judgment, range } = judgeRecording(samples, [2, 4], usual)
    expect(isRightTake({ method: 'pitch', judgment, samples })).toBeNull()
    expect(range).toBe(usual)
  }
})

test('the curves have the shape that was spoken', () => {
  const { curves, target } = judgeTones(
    trackPitch(speak(syllablesOf('2-4'))),
    [2, 4],
  )
  expect(curves).toHaveLength(2)
  expect(target).toHaveLength(2)
  const [rising, falling] = curves as [number[], number[]]
  expect(rising.at(-1)! - rising[0]!).toBeGreaterThan(1)
  expect(falling[0]! - falling.at(-1)!).toBeGreaterThan(1.5)
})
