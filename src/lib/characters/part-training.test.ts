import { expect, test } from 'bun:test'
import { MEANING_PARTS } from './meaning-parts'
import {
  addPartAnswer,
  chooseParts,
  countLearned,
  EMPTY_PART_TRAINING,
  KEPT_ANSWERS,
  parsePartTraining,
  PARTS_PER_ROUND,
  planRound,
} from './part-training'

const CHARS = MEANING_PARTS.map(({ char }) => char)
const withAnswers = (answers: Record<string, boolean[]>) => ({
  ...EMPTY_PART_TRAINING,
  answers,
})
const chosen = (answers: Record<string, boolean[]>) =>
  chooseParts(withAnswers(answers)).map(({ char }) => char)
const toCharacter = (char: string) => ({ char, pinyin: 'a1', meaning: char })

test('the first rounds bring the most useful parts, missed ones return first', () => {
  expect(chosen({})).toEqual(CHARS.slice(0, PARTS_PER_ROUND))
  const answers = {
    [CHARS[0]!]: [true, true],
    [CHARS[1]!]: [true, false],
  }
  expect(chosen(answers)).toEqual([CHARS[1]!, ...CHARS.slice(2, 6)])
})

test('once all are known, a round refreshes different ones', () => {
  const all = Object.fromEntries(CHARS.map((char) => [char, [true, true]]))
  expect(new Set(chosen(all)).size).toBe(PARTS_PER_ROUND)
  expect(countLearned(withAnswers(all))).toBe(CHARS.length)
  expect(countLearned(withAnswers({ [CHARS[0]!]: [true, false] }))).toBe(0)
})

test('a new part is shown before it is asked, a known one only asked', () => {
  const parts = MEANING_PARTS.slice(0, 3)
  const material = parts.map(({ char }) => ({
    char,
    examples: [toCharacter(`${char}1`), toCharacter(`${char}2`)],
    wrong: ['x', 'y', 'z', 'w'].map(toCharacter),
  }))
  const steps = planRound(parts, material, withAnswers({ [CHARS[0]!]: [true] }))
  const kindsOf = (char: string) =>
    steps.filter(({ part }) => part.char === char).map(({ kind }) => kind)
  expect(kindsOf(CHARS[0]!)).toEqual(['meaning', 'character'])
  expect(kindsOf(CHARS[1]!)).toEqual(['look', 'meaning', 'character'])
  expect(kindsOf(CHARS[2]!)).toEqual(['look', 'meaning', 'character'])
  for (const step of steps) {
    if (step.kind === 'look') continue
    const texts = step.options.map((o) => (typeof o === 'string' ? o : o.char))
    expect(new Set(texts).size).toBe(4)
    expect(texts).toContain(step.right)
  }
})

test('a part with nearly the same meaning is no wrong answer', () => {
  const water = MEANING_PARTS.find(({ char }) => char === '氵')!
  for (let i = 0; i < 100; i++) {
    const [step] = planRound([water], [], withAnswers({ 氵: [true] }))
    expect(step).toMatchObject({ kind: 'meaning', right: 'water' })
    expect(step!.kind === 'meaning' && step!.options).not.toContain('ice, cold')
  }
})

test('without characters to choose from, only the meaning is asked', () => {
  const steps = planRound(MEANING_PARTS.slice(0, 2), [], withAnswers({}))
  expect(steps.map(({ kind }) => kind)).toEqual([
    'look',
    'look',
    'meaning',
    'meaning',
  ])
})

test('answers are kept, but not without end, and nonsense is ignored', () => {
  let training = EMPTY_PART_TRAINING
  for (let i = 0; i < 9; i++) training = addPartAnswer(training, '口', true)
  expect(training.answers['口']).toHaveLength(KEPT_ANSWERS)
  expect(parsePartTraining(JSON.stringify(training))).toEqual(training)
  expect(parsePartTraining('{')).toEqual(EMPTY_PART_TRAINING)
  expect(parsePartTraining('{"answers":{"口":5}}')).toEqual(EMPTY_PART_TRAINING)
})
