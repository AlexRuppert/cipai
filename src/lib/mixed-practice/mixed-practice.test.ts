import { joinWords } from '@/lib/grammar/grammar'
import { describe, expect, test } from 'bun:test'
import {
  minQuestions,
  pickTheme,
  planRound,
  SAVED_ROUNDS,
  THEMES,
} from './plan'
import {
  highlight,
  isAsHeard,
  isFinished,
  joinSplitWords,
  missedWords,
  mistakesOf,
  mixedPieces,
  optionsOf,
  piecesOf,
  possibleWords,
  putRound,
  textOf,
  textsToRead,
  withAnswer,
  withOdd,
  withoutQuestion,
  withoutSynonyms,
  withQuestionAgain,
  type ListenQuestion,
  type MixedQuestion,
  type MixedRound,
  type MysteryQuestion,
  type OddQuestion,
  type ReplyQuestion,
  type RiddleQuestion,
  type SentenceQuestion,
} from './round'
import { parseRounds } from './saved-rounds'
import { findSaved, withSaved } from './saved-sentences'
import { QuestionKinds, switchFormat } from './wishes'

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
const LISTEN: ListenQuestion = {
  kind: 'listen',
  word: GAP.word,
  sentence: GAP.sentence,
  en: GAP.en,
}
const REPLY: ReplyQuestion = {
  kind: 'reply',
  word: '饿|e4',
  sentence: '我|wo3 饿|e4 了|le5 。',
  en: 'I am hungry.',
  reply: { zh: '我|wo3 也|ye3 饿|e4 。', en: 'Me too.' },
  wrong: ['他|ta1 很|hen3 高|gao1 。', '下雨|xia4yu3 了|le5 。'],
}
const MYSTERY: MysteryQuestion = {
  kind: 'mystery',
  word: '鱼|yu2',
  ask: { zh: '谁|shei2 吃|chi1 了|le5 鱼|yu2 ？', en: 'Who ate the fish?' },
  answer: 'The cat.',
  story: [
    { zh: '家|jia1 里|li3 没|mei2 人|ren2 。', en: 'Nobody was home.' },
    { zh: '猫|mao1 很|hen3 高兴|gao1xing4 。', en: 'The cat was happy.' },
  ],
  proof: 1,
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
    for (const plan of [
      planRound(WORDS),
      planRound(WORDS, word('s')),
      planRound(WORDS, undefined, { canHear: false }),
      planRound(WORDS, word('s'), { canHear: false }),
    ]) {
      expect(plan).toHaveLength(9)
      expect(plan.at(-1)!.kind).toBe('mystery')
      expect(neighborsDiffer(plan.map(({ kind }) => kind))).toBeTrue()
      expect(neighborsDiffer(plan.map((item) => item.word.word))).toBeTrue()
      for (const [, items] of Map.groupBy(
        plan.filter(({ kind }) => kind !== 'duel' && kind !== 'mystery'),
        (item) => item.word.word,
      ))
        expect(new Set(items.map(({ kind }) => kind)).size).toBe(2)
    }
  })

  test('has nothing to hear without a voice', () => {
    const hasListen = (canHear?: boolean) =>
      planRound(WORDS, undefined, { canHear }).some((q) => q.kind === 'listen')
    expect(hasListen()).toBeTrue()
    expect(hasListen(false)).toBeFalse()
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

  test('asks only in the formats that are on', () => {
    for (const similar of [undefined, word('s')])
      for (const isShort of [false, true])
        for (const off of QuestionKinds) {
          const formats = switchFormat(QuestionKinds, off)
          const plan = planRound(WORDS, similar, { formats, isShort })
          const kinds = plan.map(({ kind }) => kind)
          expect(plan).toHaveLength(isShort ? 5 : 9)
          expect(kinds).not.toContain(off)
          expect(neighborsDiffer(kinds)).toBeTrue()
          expect(neighborsDiffer(plan.map((q) => q.word.word))).toBeTrue()
          expect(new Set(plan.map((q) => q.word.word)).size).toBe(
            similar && !isShort && off !== 'duel' ? 5 : 4,
          )
        }
  })

  test('can have a single format, and a riddle if that cannot be heard', () => {
    const kinds = (canHear: boolean) => [
      ...new Set(
        planRound(WORDS, word('s'), { formats: ['listen'], canHear }).map(
          ({ kind }) => kind,
        ),
      ),
    ]
    expect(kinds(true)).toEqual(['listen'])
    expect(kinds(false)).toEqual(['riddle'])
  })

  test('keeps a format that can fill a round', () => {
    expect(switchFormat(['gap', 'duel', 'mystery'], 'gap')).toEqual([
      'gap',
      'duel',
      'mystery',
    ])
    expect(switchFormat(['gap', 'riddle'], 'gap')).toEqual(['riddle'])
    expect(switchFormat(['riddle'], 'gap')).toEqual(['gap', 'riddle'])
  })

  test('needs fewer usable questions if it is short', () => {
    expect(minQuestions(planRound(WORDS))).toBe(4)
    expect(minQuestions(planRound(WORDS, undefined, { isShort: true }))).toBe(3)
  })

  test('takes a theme that the last rounds did not have', () => {
    expect(pickTheme(THEMES.slice(1))).toBe(THEMES[0]!)
    expect(THEMES).toContain(pickTheme(THEMES))
  })
})

describe('a question', () => {
  test('mixes the right word with the wrong ones', () => {
    expect(optionsOf(GAP).map(joinWords).toSorted()).toEqual(
      ['水', '盐', '糖', '醋'].toSorted(),
    )
    expect(optionsOf(REPLY).map(joinWords).toSorted()).toEqual(
      ['我也饿。', '他很高。', '下雨了。'].toSorted(),
    )
  })

  test('shows the absurd word instead of the right one', () => {
    expect(joinWords(withOdd(ODD))).toBe('我喝桌子。')
  })

  test('has no wrong choice that means the same', () => {
    const wrong = ['糖|tang2', '醋|cu4', '水|shui3', '油|you2']
    const change = (question: MixedQuestion, same: string) =>
      withoutSynonyms(question, ({ text }) => [
        text === textOf(question.word) || text === same ? 'the same' : text,
      ])
    expect(change({ ...GAP, wrong }, '醋')).toMatchObject({
      wrong: ['糖|tang2', '水|shui3', '油|you2'],
    })
    expect(change({ ...GAP, wrong }, '山')).toMatchObject({
      wrong: wrong.slice(0, 3),
    })
    expect(change(GAP, '醋')).toBeUndefined()
    const duel = { ...GAP, kind: 'duel' as const, wrong: ['糖|tang2'] }
    expect(change(duel, '糖')).toBeUndefined()
    expect(change(duel, '山')).toEqual(duel)
    expect(change(ODD, '桌子')).toBe(ODD)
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
    expect(read(REPLY)).toEqual(['我了。', '我也。', '他很高。', '下雨了。'])
    expect(read(MYSTERY)).toEqual(['谁吃了？', '家里没人。', '猫很高兴。'])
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

describe('a sentence to hear', () => {
  const { sentence } = GAP
  test('is built from its words, whose punctuation stays in place', () => {
    expect(
      piecesOf(sentence).map(({ words, after }) => joinWords(words) + after),
    ).toEqual(['汤', '太', '淡，', '加', '盐', '吧。'])
    expect(isAsHeard(sentence, piecesOf(sentence))).toBeTrue()
    expect(isAsHeard(sentence, piecesOf(sentence).toReversed())).toBeFalse()
  })

  test('never starts in the right order', () => {
    const pieces = mixedPieces(sentence, () => 0)
    expect(pieces).toHaveLength(6)
    expect(isAsHeard(sentence, pieces)).toBeFalse()
  })

  const own = {
    point: 'ba',
    marked: '我|wo3|subject 把|ba3|把 盐|yan2|object 吃|chi1|verb 了|le5 。',
    en: 'I ate the salt.',
  }
  const salt = { word: '盐', pinyin: 'yan2', meaning: 'salt' }

  test('is a saved one with the word, unless it was heard already', () => {
    expect(findSaved(salt, [round('1')], [])).toEqual({
      kind: 'listen',
      word: '盐|yan2',
      sentence,
      en: GAP.en,
    })
    expect(findSaved(salt, [], [own])?.sentence).toBe(
      '我|wo3 把|ba3 盐|yan2 吃|chi1 了|le5 。',
    )
    const heard = round('1', { questions: [GAP, LISTEN] })
    expect(findSaved(salt, [heard], [])).toBeUndefined()
    // too short to build
    expect(
      findSaved(salt, [], [{ ...own, marked: '吃|chi1 盐|yan2 。' }]),
    ).toBeUndefined()
    expect(findSaved(word('山'), [round('1')], [own])).toBeUndefined()
  })
})

test('a saved sentence is heard only once in a round', () => {
  const planned = [0, 1].map(() => ({
    kind: 'listen' as const,
    word: { word: '盐', pinyin: 'yan2', meaning: 'salt' },
  }))
  const ready = withSaved(planned, [round('1')], []).map((q) => !!q.ready)
  expect(ready).toEqual([true, false])
})

test('a mistake comes with its reason, if there is one', () => {
  const question = { ...GAP, whys: { 糖: 'Sugar is sweet.' } }
  expect(mistakesOf(question, ['醋', '糖'])).toEqual([
    { zh: '醋|cu4', why: undefined },
    { zh: '糖|tang2', why: 'Sugar is sweet.' },
  ])
  expect(mistakesOf(ODD, ['我'])).toEqual([])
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

  describe('gets a removed question back', () => {
    const questions = [GAP, RIDDLE, ODD]
    const undo = (answers: boolean[], index: number, next: boolean[] = []) => {
      const before = round('1', { questions, answers })
      const rest = next.reduce(withAnswer, withoutQuestion(before, index))
      const removed = {
        question: questions[index]!,
        index,
        answer: answers[index],
      }
      const result = withQuestionAgain(rest, removed, index)
      return { ...result.round, position: result.position }
    }

    test('with its answer, while the next question stays open', () => {
      expect(undo([true, false], 1)).toMatchObject({
        questions,
        answers: [true, false],
        position: 2,
      })
    })
    test('without an answer, to be asked now', () => {
      expect(undo([true], 1)).toMatchObject({
        questions,
        answers: [true],
        position: 1,
      })
    })
    test('after the question that was answered meanwhile', () => {
      expect(undo([true], 1, [false])).toMatchObject({
        questions: [GAP, ODD, RIDDLE],
        answers: [true, false],
        position: 1,
      })
    })
    test('to be asked first, if the round has just started again', () => {
      expect(undo([true, false, true], 0)).toMatchObject({
        questions,
        answers: [true, false, true],
        position: 0,
      })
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
  const good = round('1', {
    questions: [GAP, RIDDLE, ODD, LISTEN, REPLY, MYSTERY],
    answers: [true],
  })
  expect(parseRounds(JSON.parse(JSON.stringify([good])))).toEqual([good])
  const explained = {
    ...good,
    questions: [
      { ...GAP, whys: { 糖: 'Too sweet.' } },
      { ...ODD, why: 'Nobody drinks tables.' },
    ],
  }
  expect(parseRounds([explained])).toEqual([explained])
  expect(
    parseRounds([
      null,
      { ...good, theme: undefined },
      { ...good, questions: [{ ...GAP, wrong: 'x' }] },
      { ...good, questions: [{ ...RIDDLE, clues: [{}] }] },
      { ...good, questions: [{ ...ODD, odd: undefined }] },
      { ...good, answers: ['yes'] },
      { ...good, questions: [{ ...GAP, whys: { 糖: 1 } }] },
      { ...good, questions: [{ ...ODD, why: {} }] },
      { ...good, questions: [{ ...REPLY, reply: undefined }] },
      { ...good, questions: [{ ...MYSTERY, proof: 2 }] },
      { ...good, questions: [{ ...MYSTERY, answer: '' }] },
      { ...good, answers: Array(7).fill(true) },
      good,
    ]),
  ).toEqual([good])
  expect(parseRounds(null)).toEqual([])
})
