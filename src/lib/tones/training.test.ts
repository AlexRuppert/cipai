import { describe, expect, test } from 'bun:test'
import {
  addAnswer,
  certaintyOf,
  chooseRound,
  EMPTY_TRAINING,
  findExample,
  PAIRS,
  parseTraining,
  ROUND_LENGTH,
  SINGLES,
  soundOf,
  type Training,
  type TrainingWord,
} from './training'

/** Always the same numbers, so that a failure can be repeated. */
function seeded(seed = 1) {
  return () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
}

const toTones = (sound: string) => sound.split('-')

// 妈 and 马 stand for any character; words ending in 子 may be neutral
const WORDS: TrainingWord[] = [...SINGLES, ...PAIRS].flatMap((sound, index) =>
  [0, 1, 2, 3].map((n) => ({
    id: index * 10 + n,
    charText: { 1: '妈', 2: sound.endsWith('5') ? '马子' : '马路' }[
      toTones(sound).length
    ]!,
    pinyinText: toTones(sound)
      .map((tone) => `ma${tone}`)
      .join(''),
    isOwn: n === 0,
  })),
)
const answered = (answers: Training['answers']): Training => ({
  ...EMPTY_TRAINING,
  answers,
})
const always = (isRight: boolean, sounds: string[]) =>
  Object.fromEntries(
    sounds.map((sound) => [sound, Array.from({ length: 5 }, () => isRight)]),
  )

describe('a round', () => {
  test('has two single tones, then different pairs, first from the library', () => {
    const round = chooseRound(WORDS, EMPTY_TRAINING, seeded())
    const sounds = round.map((word) => soundOf(word)!)
    expect(round).toHaveLength(ROUND_LENGTH)
    expect(new Set(round).size).toBe(ROUND_LENGTH)
    expect(sounds.map((sound) => sound.length)).toEqual([
      1, 1, 3, 3, 3, 3, 3, 3, 3, 3,
    ])
    expect(round.filter(({ isOwn }) => isOwn).length).toBeGreaterThan(6)
  })

  test('drops single tones once they are certain', () => {
    const training = answered(always(true, SINGLES))
    const round = chooseRound(WORDS, training, seeded())
    expect(round).toHaveLength(ROUND_LENGTH)
    expect(round.every((word) => soundOf(word)!.length === 3)).toBe(true)
  })

  test('asks what went wrong more often, and certain pairs still at times', () => {
    const training = answered({
      ...always(true, [...SINGLES, ...PAIRS]),
      '2-3': [false, false],
    })
    const random = seeded()
    const counts: Record<string, number> = {}
    for (let i = 0; i < 100; i++)
      for (const word of chooseRound(WORDS, training, random)) {
        const sound = soundOf(word)!
        counts[sound] = (counts[sound] ?? 0) + 1
      }
    expect(counts['2-3']).toBeGreaterThan(120)
    for (const pair of PAIRS) {
      expect(counts[pair]).toBeGreaterThan(20)
      if (pair !== '2-3') expect(counts[pair]).toBeLessThan(80)
    }
  })

  test('avoids words heard lately and still works with few words', () => {
    const own = WORDS.filter(({ isOwn }) => isOwn).map(({ id }) => id)
    const heard = { ...EMPTY_TRAINING, recentIds: own }
    expect(chooseRound(WORDS, heard, seeded()).some(({ isOwn }) => isOwn)).toBe(
      false,
    )

    const few = WORDS.filter((word) => soundOf(word) === '2-3').slice(0, 1)
    const recentIds = few.map(({ id }) => id)
    expect(chooseRound(few, { ...EMPTY_TRAINING, recentIds })).toEqual(few)
    expect(chooseRound([], EMPTY_TRAINING)).toEqual([])
  })
})

test('certainty follows the last five answers', () => {
  const certainty = (answers: string) =>
    certaintyOf([...answers].map((answer) => answer === '1'))
  expect(certainty('')).toBe('new')
  expect(certainty('111')).toBe('learning')
  expect(certainty('1111')).toBe('certain')
  expect(certainty('0111')).toBe('learning')
  expect(certainty('01111')).toBe('certain')
  expect(certainty('11110')).toBe('learning')
  expect(certainty('1100')).toBe('unsure')
  expect(certainty('00011111')).toBe('certain')
})

test('answers and words are kept, but not without end', () => {
  let training = EMPTY_TRAINING
  for (let id = 0; id < 200; id++)
    training = addAnswer(training, { id, sound: '1-4', isRight: id % 2 === 0 })
  training = addAnswer(training, { id: 199, sound: '1-4', isRight: true })
  expect(training.answers['1-4']).toHaveLength(8)
  expect(training.recentIds).toHaveLength(80)
  expect(training.recentIds.at(-1)).toBe(199)
  expect(parseTraining(JSON.stringify(training))).toEqual(training)
})

test('unusable stored data is ignored', () => {
  for (const stored of [null, '', '{', '[]', '7', '{"answers":3}'])
    expect(parseTraining(stored)).toEqual(EMPTY_TRAINING)
  expect(
    parseTraining('{"answers":{"9-9":[true],"1":[1],"2":[true]}}').answers,
  ).toEqual({ 2: [true] })
})

test('a mistake is compared with a real word, best with the same syllable', () => {
  const word = (id: number, charText: string, pinyinText: string) => ({
    id,
    charText,
    pinyinText,
    isOwn: id > 2,
  })
  const words = [
    word(1, '马', 'ma3'),
    word(2, '水果', 'shui3guo3'),
    word(3, '我', 'wo3'),
  ]
  const than = { charText: '妈', pinyinText: 'ma1' }
  expect(findExample('3', than, words)?.id).toBe(1)
  expect(findExample('3', { ...than, pinyinText: 'ta1' }, words)?.id).toBe(3)
  expect(findExample('2-3', than, words)?.id).toBe(2)
  expect(findExample('3-3', than, words)).toBeUndefined()
})
