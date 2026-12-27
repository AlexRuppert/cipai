import { joinWords } from '@/lib/grammar/grammar'
import { describe, expect, test } from 'bun:test'
import { pickTheme, planRound, SAVED_ROUNDS, THEMES } from './plan'
import {
  highlight,
  isFinished,
  joinSplitWords,
  missedWords,
  optionsOf,
  possibleWords,
  putRound,
  textsToRead,
  withAnswer,
  withOdd,
  withoutQuestion,
  type MixedQuestion,
  type MixedRound,
  type OddQuestion,
  type RiddleQuestion,
  type SentenceQuestion,
} from './round'
import { parseRounds } from './saved-rounds'

const word = (text: string) => ({ word: text, pinyin: 'x1', meaning: text })
const WORDS = ['a', 'b', 'c', 'd'].map(word)

const GAP: SentenceQuestion = {
  kind: 'gap',
  word: '盐|yan2',
  sentence: '汤|tang1 太|tai4 淡|dan4 ，| 加|jia1 盐|yan2 吧|ba5 。',
  en: 'The soup is bland, add salt.',
  wrong: ['糖|tang2', '醋|cu4', '水|shui3'],
}
const RIDDLE: RiddleQuestion = {
  kind: 'riddle',
  word: '鱼|yu2',
  clues: [{ zh: '很|hen3 新|xin1 鲜|xian1 。', en: 'Very fresh.' }],
  wrong: ['猫|mao1', '狗|gou3', '鸟|niao3'],
}
const ODD: OddQuestion = {
  kind: 'odd',
  word: '喝|he1',
  sentence: '我|wo3 喝|he1 咖啡|ka1fei1 。',
  en: 'I drink coffee.',
  right: '咖啡|ka1fei1',
  odd: '桌子|zhuo1zi5',
}
const round = (id: string, state: Partial<MixedRound> = {}): MixedRound => ({
  id,
  theme: THEMES[0]!,
  questions: [GAP, RIDDLE, ODD],
  answers: [],
  ...state,
})

describe('the plan', () => {
  const neighborsDiffer = (values: string[]) =>
    values.every((value, index) => value !== values[index + 1])

  test('asks each word in two formats, never the same twice in a row', () => {
    for (const plan of [planRound(WORDS), planRound(WORDS, word('s'))]) {
      expect(plan).toHaveLength(8)
      expect(neighborsDiffer(plan.map(({ kind }) => kind))).toBeTrue()
      expect(neighborsDiffer(plan.map((item) => item.word.word))).toBeTrue()
      for (const [, items] of Map.groupBy(
        plan.filter(({ kind }) => kind !== 'duel'),
        (item) => item.word.word,
      ))
        expect(new Set(items.map(({ kind }) => kind)).size).toBe(2)
    }
  })

  test('has a duel in both directions only with a similar word', () => {
    const duels = (similar?: ReturnType<typeof word>) =>
      planRound(WORDS, similar)
        .filter(({ kind }) => kind === 'duel')
        .map((item) => [item.word.word, item.other?.word])
    expect(duels()).toEqual([])
    expect(duels(word('s'))).toEqual([
      ['a', 's'],
      ['s', 'a'],
    ])
    expect(planRound(WORDS.slice(1))).toEqual([])
  })

  test('takes a theme that the last rounds did not have', () => {
    expect(pickTheme(THEMES.slice(1))).toBe(THEMES[0]!)
    expect(THEMES).toContain(pickTheme(THEMES))
  })
})

describe('a question', () => {
  test('mixes the right word with the wrong ones', () => {
    expect(
      optionsOf(GAP)
        .map(({ text }) => text)
        .toSorted(),
    ).toEqual(['水', '盐', '糖', '醋'].toSorted())
  })

  test('shows the absurd word instead of the right one', () => {
    expect(joinWords(withOdd(ODD))).toBe('我喝桌子。')
  })

  test('marks a word for the answer', () => {
    expect(highlight(ODD.sentence, '咖啡')).toBe(
      '我|wo3 喝|he1 咖啡|ka1fei1|咖啡 。',
    )
  })

  test('counts all words to read, but not the one that it is about', () => {
    const read = (question: MixedQuestion) =>
      textsToRead(question).map(joinWords)
    expect(read(GAP)).toEqual(['汤太淡，加吧。'])
    expect(read(ODD)).toEqual(['我咖啡。桌子'])
    expect(read(RIDDLE)).toEqual(['很新鲜。'])
  })

  test('gets back words that AI split, except those it is about', () => {
    const known = ['新鲜', '加盐']
    expect(possibleWords(RIDDLE).map(({ text }) => text)).toContain('新鲜')
    const join = (question: MixedQuestion) =>
      joinSplitWords(question, ({ text }) => known.includes(text))
    expect(join(RIDDLE)).toMatchObject({
      clues: [{ zh: '很|hen3 新鲜|xin1xian1 。' }],
    })
    expect(join(GAP)).toMatchObject({
      sentence: expect.stringContaining('加|jia1 盐|yan2'),
    })
  })
})

describe('a round', () => {
  test('ends with the words that were missed, each once', () => {
    const done = round('1', {
      questions: [GAP, RIDDLE, { ...ODD, word: GAP.word }],
      answers: [false, true, false],
    })
    expect(isFinished(done)).toBeTrue()
    expect(missedWords(done)).toEqual([GAP.word])
  })

  test('keeps its result until it is played again', () => {
    const done = round('a', { answers: [true, false, true] })
    expect(withAnswer(done, false).answers).toEqual([false])
    expect(withAnswer(withAnswer(done, false), true).answers).toEqual([
      false,
      true,
    ])
  })

  test('loses a bad question with its answer', () => {
    const answered = round('1', { answers: [true, false] })
    expect(withoutQuestion(answered, 1)).toMatchObject({
      questions: [GAP, ODD],
      answers: [true],
    })
  })

  test('is kept with the last few, the newest first', () => {
    const rounds = ['1', '2', '3', '4', '5', '6'].reduce<MixedRound[]>(
      (all, id) => putRound(all, round(id)),
      [],
    )
    const ids = (all: MixedRound[]) => all.map(({ id }) => id)
    expect(ids(rounds)).toEqual(['6', '5', '4', '3', '2'])
    expect(rounds).toHaveLength(SAVED_ROUNDS)
    const changed = putRound(rounds, round('4', { answers: [true] }))
    expect(ids(changed)).toEqual(ids(rounds))
    expect(changed[2]!.answers).toEqual([true])
    expect(ids(putRound(rounds, round('4', { questions: [] })))).toEqual([
      '6',
      '5',
      '3',
      '2',
    ])
  })
})

test('damaged rounds on the device are skipped', () => {
  const good = round('1', { answers: [true] })
  expect(parseRounds(JSON.parse(JSON.stringify([good])))).toEqual([good])
  expect(
    parseRounds([
      null,
      { ...good, theme: undefined },
      { ...good, questions: [{ ...GAP, wrong: 'x' }] },
      { ...good, questions: [{ ...RIDDLE, clues: [{}] }] },
      { ...good, questions: [{ ...ODD, odd: undefined }] },
      { ...good, answers: ['yes'] },
      { ...good, answers: [true, true, true, true] },
      good,
    ]),
  ).toEqual([good])
  expect(parseRounds(null)).toEqual([])
})
