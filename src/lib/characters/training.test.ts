import { describe, expect, test } from 'bun:test'
import { toggleLeftOut, toggleSoon } from '../training/choices'
import {
  addAnswer,
  askAbout,
  chooseCharacters,
  countGroups,
  EMPTY_TRAINING,
  parseTraining,
  reasonFor,
  ROUND_LENGTH,
  splitAtGap,
  usedGroup,
  type CharacterTraining,
  type TrainingCharacter,
  type TrainingWord,
} from './training'

/** Always the same numbers, so that a failure can be repeated. */
function seeded(seed = 1) {
  return () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
}

function chooseRound(
  characters: TrainingCharacter[],
  words: ReadonlyMap<number, TrainingWord>,
  training: CharacterTraining,
  random?: () => number,
) {
  const library = {
    chars: characters.map(({ char }) => char),
    texts: new Set([...words.values()].map(({ charText }) => charText)),
    sounds: [],
  }
  const chosen = chooseCharacters(characters, training, random)
  return askAbout(chosen, words, library, random)
}

const CHARS = [...'电脑影视机话灯车站票钱包水果汁瓶']
const WORDS = new Map<number, TrainingWord>(
  CHARS.map((char, id) => [
    id,
    {
      id,
      charText: `${char}子`,
      pinyinText: 'a1zi5',
      definitions: [`meaning ${id}`],
      isKnown: true,
      isReviewed: true,
    },
  ]),
)
const CHARACTERS: TrainingCharacter[] = CHARS.map((char, id) => ({
  char,
  isKnown: true,
  isReviewed: true,
  readings: [
    { pinyin: 'a1', isKnown: true, definitions: ['meaning'], wordIds: [id] },
  ],
  lookalikes: ['甲', '乙', '丙', '丁'],
  family: null,
}))

describe('a round', () => {
  test('asks different characters in all three ways', () => {
    const round = chooseRound(CHARACTERS, WORDS, EMPTY_TRAINING, seeded())
    expect(round).toHaveLength(ROUND_LENGTH)
    expect(new Set(round.map(({ character }) => character.char)).size).toBe(
      ROUND_LENGTH,
    )
    for (const kind of ['recall', 'gap', 'lookalikes'])
      expect(round.filter((q) => q.kind === kind).length).toBeGreaterThan(2)
  })

  test('has four different answers, one of them right', () => {
    const random = seeded()
    for (let i = 0; i < 50; i++)
      for (const question of chooseRound(
        CHARACTERS,
        WORDS,
        EMPTY_TRAINING,
        random,
      )) {
        if (question.kind === 'recall') continue
        expect(new Set(question.options).size).toBe(4)
        expect(question.options).toContain(question.character.char)
      }
  })

  test('has no wrong answer that makes another word of the library', () => {
    // every other character fits in front of 子 too, so only the lookalikes are left
    const random = seeded()
    const gaps = Array.from({ length: 30 }, () =>
      chooseRound(CHARACTERS, WORDS, EMPTY_TRAINING, random),
    )
      .flat()
      .filter((question) => question.kind === 'gap')
    expect(gaps.length).toBeGreaterThan(0)
    for (const { options, character } of gaps)
      for (const other of options.filter((o) => o !== character.char))
        expect(character.lookalikes).toContain(other)
  })

  test('recalls what can be asked in no other way', () => {
    const plain = CHARACTERS.slice(0, 3).map((character) => ({
      ...character,
      lookalikes: [],
    }))
    const round = chooseRound(plain, new Map(), EMPTY_TRAINING, seeded())
    expect(round.map(({ kind }) => kind)).toEqual([
      'recall',
      'recall',
      'recall',
    ])
    expect(chooseRound([], new Map(), EMPTY_TRAINING)).toEqual([])
  })

  test('asks shaky characters more often than certain ones', () => {
    const certain = Array.from({ length: 5 }, () => true)
    const answers = Object.fromEntries(
      CHARS.map((char, i) => [char, i < 3 ? [false, false] : certain]),
    )
    const random = seeded()
    let shaky = 0
    for (let i = 0; i < 50; i++)
      shaky += chooseRound(
        CHARACTERS,
        WORDS,
        { ...EMPTY_TRAINING, answers },
        random,
      ).filter(({ character }) => CHARS.indexOf(character.char) < 3).length
    expect(shaky).toBeGreaterThan(130) // of 150
  })

  test('avoids recent characters, but repeats the oldest if there are few', () => {
    const recent = CHARS.slice(0, 5)
    const all = chooseRound(CHARACTERS, WORDS, {
      ...EMPTY_TRAINING,
      recent,
    })
    const chars = all.map(({ character }) => character.char)
    expect(chars.filter((char) => recent.includes(char))).toEqual([])

    const few = CHARACTERS.slice(0, 12)
    const asked = { ...EMPTY_TRAINING, recent: CHARS.slice(0, 12) }
    const again = chooseRound(few, WORDS, asked)
    expect(again.map(({ character }) => character.char).toSorted()).toEqual(
      CHARS.slice(0, 10).toSorted(),
    )
  })
})

describe('a question about the sound', () => {
  const clear: TrainingCharacter = {
    char: '清',
    isKnown: true,
    isReviewed: true,
    readings: [
      { pinyin: 'qing1', isKnown: true, definitions: ['clear'], wordIds: [] },
    ],
    lookalikes: [],
    family: {
      pinyin: 'qing1',
      part: { char: '青', pinyin: 'qing1' },
      relative: { char: '请', pinyin: 'qing3' },
      allReadings: ['qing1', 'cheng2'],
    },
  }
  const ask = (sounds: string[], random = seeded()) =>
    askAbout(
      [clear, clear],
      new Map(),
      { chars: [], texts: new Set(), sounds },
      random,
    ).filter((question) => question.kind === 'sound')

  test('has only wrong answers that are other syllables, the closest first', () => {
    const sounds = [
      'qing3',
      'cheng2',
      'ma5',
      'da4',
      'ting1',
      'ting2',
      'bing4',
      'ming2',
      'xi3',
    ]
    const random = seeded()
    for (let i = 0; i < 20; i++) {
      const [question] = ask(sounds, random)
      expect(question!.options).toHaveLength(4)
      expect(question!.options).toContain('qing1')
      const syllables = question!.options.map((o) => o.slice(0, -1))
      expect(syllables.toSorted()).toEqual(['bing', 'ming', 'qing', 'ting'])
    }
  })

  test('is not asked without enough wrong answers', () => {
    expect(ask(['qing3', 'da4', 'da2', 'ma1'])).toEqual([])
  })
})

test('a gap can come from any word of the character', () => {
  const gaps = Array.from({ length: 20 }, (_, seed) =>
    chooseRound(
      CHARACTERS.map((c, id) => ({ ...c, lookalikes: [], id })),
      new Map([
        [0, { ...WORDS.get(0)!, charText: '电脑' }],
        [1, { ...WORDS.get(1)!, charText: '电影' }],
      ]),
      EMPTY_TRAINING,
      seeded(seed + 1),
    ),
  )
    .flat()
    .filter((question) => question.kind === 'gap')
  expect(gaps.length).toBeGreaterThan(0)
  for (const { options, word, character } of gaps)
    for (const other of options.filter((o) => o !== character.char))
      expect(['电脑', '电影']).not.toContain(
        word.charText.replace(character.char, other),
      )
})

test('a gap hides the character everywhere in the word', () => {
  expect(splitAtGap({ charText: '看一看' }, '看')).toEqual([null, '一', null])
})

test('answers are kept, but not without end', () => {
  let training = EMPTY_TRAINING
  for (let i = 0; i < 20; i++) training = addAnswer(training, '电', i > 18)
  for (const char of CHARS) training = addAnswer(training, char, true)
  expect(training.answers['电']).toHaveLength(5)
  expect(training.recent.at(-1)).toBe(CHARS.at(-1)!)
  expect(training.recent.filter((char) => char === '电')).toHaveLength(1)
  expect(parseTraining(JSON.stringify(training))).toEqual(training)
})

test('unusable stored data is ignored', () => {
  for (const stored of [
    null,
    '',
    '{',
    '[]',
    '7',
    '{"answers":3}',
    '{"group":"x","soon":1}',
  ])
    expect(parseTraining(stored)).toEqual(EMPTY_TRAINING)
  expect(
    parseTraining('{"answers":{"电":[1],"脑":[true]},"recent":[1,"脑"]}'),
  ).toEqual({ ...EMPTY_TRAINING, answers: { 脑: [true] }, recent: ['脑'] })
})

describe('what the user can change', () => {
  /** 电 and 脑 are learning, 影 was missed, all others were right. */
  const characters = CHARS.map((char, i) => ({ char, isKnown: i > 1 }))
  const answers = Object.fromEntries(
    CHARS.slice(0, 14).map((char, i) => [char, [i !== 2]]),
  )
  const training: CharacterTraining = { ...EMPTY_TRAINING, answers }
  const choose = (changes: Partial<CharacterTraining>) =>
    chooseCharacters(characters, { ...training, ...changes }, seeded()).map(
      ({ char }) => char,
    )

  test('a round comes only from the chosen group, even if that is short', () => {
    expect(countGroups(characters, training)).toEqual({
      all: 16,
      missed: 1,
      learning: 2,
      new: 2,
    })
    expect(choose({ group: 'missed' })).toEqual(['影'])
    expect(choose({ group: 'learning' }).toSorted()).toEqual(['电', '脑'])
    expect(choose({ group: 'new' }).toSorted()).toEqual(['汁', '瓶'])
    expect(choose({ group: 'missed', recent: ['影'] })).toEqual(['影'])
  })

  test('an empty group gives a round from all', () => {
    const empty = { ...EMPTY_TRAINING, group: 'missed' as const }
    expect(usedGroup(characters, empty)).toBe('all')
    expect(chooseCharacters(characters, empty)).toHaveLength(ROUND_LENGTH)
  })

  test('chosen characters come first, whatever the group and the last rounds', () => {
    const soon = ['车', '站']
    expect(choose({ soon, group: 'missed', recent: soon })).toEqual([
      ...soon,
      '影',
    ])
    expect(choose({ soon: CHARS.slice(0, 12) })).toEqual(CHARS.slice(0, 10))
    expect(choose({ soon: ['没'] })).not.toContain('没')
  })

  test('characters left out are neither asked nor counted', () => {
    const leftOut = CHARS.slice(0, 14)
    expect(choose({ leftOut }).toSorted()).toEqual(['汁', '瓶'])
    expect(countGroups(characters, { ...training, leftOut }).all).toBe(2)
    expect(choose({ leftOut: CHARS })).toEqual([])
  })

  test('leaving out and training soon exclude each other', () => {
    const soon = toggleSoon(training, '电')
    expect(soon.soon).toEqual(['电'])
    const leftOut = toggleLeftOut(soon, '电')
    expect(leftOut).toMatchObject({ soon: [], leftOut: ['电'] })
    expect(toggleSoon(leftOut, '电')).toEqual(soon)
    expect(toggleSoon(soon, '电')).toEqual(training)
    expect(toggleLeftOut(leftOut, '电')).toEqual(training)
  })

  test('an answer uses up the wish to train a character', () => {
    const asked = addAnswer({ ...training, soon: ['电', '脑'] }, '电', true)
    expect(asked.soon).toEqual(['脑'])
  })

  test('each character has the reason that matters most', () => {
    const reasons = (soon: string[]) =>
      ['影', '瓶', '电', '视'].map((char) =>
        reasonFor(
          characters.find((c) => c.char === char)!,
          {
            ...training,
            soon,
          },
        ),
      )
    expect(reasons([])).toEqual(['missed', 'new', 'learning', 'refresh'])
    expect(reasons(['影', '瓶'])).toEqual([
      'chosen',
      'chosen',
      'learning',
      'refresh',
    ])
  })

  test('choices are kept, also next to answers from before they existed', () => {
    const chosen: CharacterTraining = {
      ...training,
      group: 'new',
      soon: ['电'],
      leftOut: ['脑'],
    }
    expect(parseTraining(JSON.stringify(chosen))).toEqual(chosen)
    expect(parseTraining(JSON.stringify({ answers, recent: [] }))).toEqual(
      training,
    )
  })
})

test('characters that the user confused are always among the wrong answers', () => {
  const library = {
    chars: CHARS,
    texts: new Set<string>(),
    sounds: [],
    confusedWith: (char: string) => (char === '电' ? ['瓶', '电脑'] : []),
  }
  const [first] = CHARACTERS
  const kinds = new Set<string>()
  for (let seed = 1; seed < 30; seed++) {
    const [question] = askAbout([first!], WORDS, library, seeded(seed * 999))
    kinds.add(question!.kind)
    if (!('options' in question!)) continue
    expect(question.options).toContain('瓶')
    expect(question.options).not.toContain('电脑')
  }
  expect(kinds).toContain('gap')
})
