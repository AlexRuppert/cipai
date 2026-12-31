import { describe, expect, test } from 'bun:test'
import { certaintyOf } from '../training/certainty'
import { toggleLeftOut, toggleSoon } from '../training/choices'
import {
  addAnswer,
  chooseRound,
  compareWith,
  countGroups,
  EMPTY_TRAINING,
  findExample,
  PAIRS,
  nameOfSound,
  parseTraining,
  reasonFor,
  ROUND_LENGTH,
  SINGLES,
  soundOf,
  SOUNDS,
  type Training,
  type TrainingWord,
} from './training'
import { isBeginner, summarize } from '../training/rounds'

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

describe('what the user can change', () => {
  const certain = always(true, [...SINGLES, ...PAIRS])
  const training = answered({ ...certain, '2-3': [true, false], '3': [false] })
  const soundsOf = (changes: Partial<Training>, random = seeded()) =>
    chooseRound(WORDS, { ...training, ...changes }, random).map((word) =>
      soundOf(word)!,
    )

  test('a small group is mixed with others, so that the answer stays open', () => {
    expect(countGroups(training)).toEqual({
      all: 23,
      missed: 2,
      learning: 0,
      new: 0,
    })
    const sounds = soundsOf({ group: 'missed' })
    expect(sounds).toHaveLength(ROUND_LENGTH)
    expect(sounds.filter((sound) => sound === '2-3')).toHaveLength(2)
    expect(sounds.slice(0, 2)).toContain('3')
    expect(new Set(sounds.slice(0, 2)).size).toBe(2)
  })

  test('the summary counts each sound once, and what is left out only there', () => {
    expect(
      summarize(SOUNDS, {
        ...EMPTY_TRAINING,
        answers: {
          1: [true, true, true, true],
          2: [true],
          3: [true, false],
          4: [true, true, true, true],
        },
        leftOut: ['4', '1-1'],
      }),
    ).toEqual({ certain: 1, learning: 1, unsure: 1, new: 18, leftOut: 2 })
  })

  test('explanations are for the first ten answers', () => {
    const after = (answers: Training['answers']) =>
      isBeginner({ ...EMPTY_TRAINING, answers })
    expect(after({})).toBe(true)
    expect(after({ 1: Array(8).fill(true), 2: [false] })).toBe(true)
    expect(after({ 1: Array(8).fill(true), 2: [false, true] })).toBe(false)
  })

  test('a large group fills the round', () => {
    const wrong = always(false, PAIRS.slice(0, 6))
    const answers = { ...certain, ...wrong }
    for (const sound of soundsOf({ group: 'missed', answers }))
      expect(PAIRS.slice(0, 6)).toContain(sound)
  })

  test('an empty group gives a full round', () => {
    expect(soundsOf({ group: 'new' })).toHaveLength(ROUND_LENGTH)
  })

  test('chosen sounds are always asked, even certain ones', () => {
    const random = seeded()
    for (let i = 0; i < 20; i++) {
      const sounds = soundsOf({ soon: ['1-1', '4', '4-5'] }, random)
      expect(sounds).toEqual(expect.arrayContaining(['1-1', '4', '4-5']))
      expect(sounds).toHaveLength(ROUND_LENGTH)
    }
    expect(soundsOf({ soon: PAIRS })).toHaveLength(ROUND_LENGTH)
  })

  test('sounds left out are never asked', () => {
    const random = seeded()
    for (let i = 0; i < 20; i++)
      expect(soundsOf({ leftOut: ['2-3', '3'] }, random)).not.toContain('2-3')
    expect(soundsOf({ leftOut: [...SINGLES, ...PAIRS] })).toEqual([])
    expect(new Set(soundsOf({ leftOut: PAIRS }))).toEqual(new Set(SINGLES))
  })

  test('the wish for a sound is used up by an answer to it', () => {
    const chosen = toggleSoon(toggleSoon(training, '1-1'), '4')
    const after = addAnswer(chosen, { id: 1, sound: '4', isRight: true })
    expect(after.soon).toEqual(['1-1'])
    expect(toggleLeftOut(after, '1-1')).toMatchObject({
      soon: [],
      leftOut: ['1-1'],
    })
  })

  test('each sound has the reason that matters most', () => {
    const some = {
      ...training,
      answers: { '2-3': [false], '1-1': [true], '4': certain['4']! },
      soon: ['1-2'],
    }
    expect(
      ['1-2', '2-3', '1-3', '1-1', '4'].map((s) => reasonFor(s, some)),
    ).toEqual(['chosen', 'missed', 'new', 'learning', 'refresh'])
  })

  test('choices are kept, but not about sounds that do not exist', () => {
    const chosen = { ...training, group: 'new' as const, leftOut: ['1-1'] }
    expect(parseTraining(JSON.stringify(chosen))).toEqual(chosen)
    expect(parseTraining('{"soon":["9","2"],"leftOut":["3-3"]}')).toEqual({
      ...EMPTY_TRAINING,
      soon: ['2'],
    })
  })
})

test('sounds have names', () => {
  expect(nameOfSound('3')).toBe('Third tone')
  expect(nameOfSound('2-5')).toBe('2 – neutral')
})

test('a pair is compared with the same syllables, or at least with one', () => {
  const word = (id: number, charText: string, pinyinText: string) => ({
    id,
    charText,
    pinyinText,
    isOwn: id === 1,
  })
  const own = word(1, '现在', 'xian4zai4')
  const oneSame = word(2, '汉字', 'han4zi4')
  const same = word(3, '示例', 'shi4chang4')
  const than = { charText: '市场', pinyinText: 'shi4chang3' }
  expect(findExample('4-4', than, [own, oneSame, same])).toBe(same)
  expect(
    findExample('4-4', { charText: '汉语', pinyinText: 'han4yu3' }, [
      own,
      oneSame,
    ]),
  ).toBe(oneSame)
  expect(findExample('4-4', than, [oneSame, own])).toBe(own)
})

describe('a comparison after a mistake', () => {
  const than = { charText: '市场', pinyinText: 'shi4chang3' }
  const similar = {
    id: 1,
    charText: '是非',
    pinyinText: 'shi4fei1',
    isOwn: true,
  }
  const same = {
    id: 2,
    charText: '示昌',
    pinyinText: 'shi4chang1',
    isOwn: false,
  }
  const sounds = {
    written: ['shi4chang3', 'shi2chang2'],
    chars: [
      { char: '市', pinyin: 'shi4' },
      { char: '时', pinyin: 'shi2' },
      { char: '昌', pinyin: 'chang1' },
      { char: '常', pinyin: 'chang2' },
    ],
  }

  test('prefers a real word with the same syllables', () => {
    expect(compareWith('4-1', than, [similar, same], sounds)).toMatchObject({
      charText: '示昌',
      isMadeUp: false,
    })
  })

  test('otherwise makes up the sound, and tells if there is such a word', () => {
    expect(compareWith('4-1', than, [similar], sounds)).toEqual({
      charText: '市昌',
      pinyinText: 'shi4chang1',
      isMadeUp: true,
      isWritten: false,
    })
    expect(compareWith('2-2', than, [similar], sounds)).toMatchObject({
      charText: '时常',
      isWritten: true,
    })
  })

  test('takes a less similar word for what no voice can say', () => {
    // no character for shi1, and a neutral tone depends on the word
    const other = { ...similar, pinyinText: 'fei1ji1', charText: '飞机' }
    expect(compareWith('1-1', than, [other], sounds)?.charText).toBe('飞机')
    expect(compareWith('4-5', than, [similar], sounds)).toBeUndefined()
    expect(compareWith('3-3', than, [similar], sounds)).toBeUndefined()
    const none = { written: [], chars: [] }
    expect(compareWith('4-1', than, [similar], none)?.charText).toBe('是非')
  })
})
