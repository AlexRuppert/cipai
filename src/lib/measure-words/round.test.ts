import { expect, test } from 'bun:test'
import { NO_CHOICES } from '../training/choices'
import { GENERAL, MEASURE_WORDS } from './measure-words'
import {
  countLearned,
  fits,
  measureOf,
  phraseOf,
  planRound,
  WORDS_PER_ROUND,
  type MeasureQuestion,
} from './round'

const TEXTS = MEASURE_WORDS.map(({ text }) => text)
const withAnswers = (answers: Record<string, boolean[]> = {}) => ({
  answers,
  ...NO_CHOICES,
})
const known = withAnswers(
  Object.fromEntries(TEXTS.map((text) => [text, [true, true]])),
)
const nobody = () => false
const plan = (training = withAnswers()) => planRound(training, nobody)
const questionsOf = (steps: ReturnType<typeof planRound>) =>
  steps.filter((step): step is MeasureQuestion => step.kind !== 'look')
/** Enough to have every measure word many times. */
const many = Array.from({ length: 400 }, () => questionsOf(plan(known))).flat()

test('a wrong answer is never right too, and all four are different', () => {
  const unfair = many.filter((question) => {
    const { measure, noun } = question
    const fitting =
      question.kind === 'noun'
        ? question.options.filter((option) => fits(measure, option))
        : question.options.filter((option) => fits(option, noun))
    const texts = new Set(question.options.map(({ text }) => text))
    return fitting.length !== 1 || texts.size !== 4
  })
  expect(unfair).toEqual([])
  expect(new Set(many.map(({ measure }) => measure)).size).toBe(TEXTS.length)
})

test('个 is often offered where it is wrong, and about a third is reversed', () => {
  const general = MEASURE_WORDS.find(({ text }) => text === GENERAL)!
  const wrong = many.flatMap((question) =>
    question.kind === 'measure' && !fits(general, question.noun)
      ? [question.options.includes(general)]
      : [],
  )
  const share = wrong.filter(Boolean).length / wrong.length
  expect(share).toBeGreaterThan(0.55)
  expect(share).toBeLessThan(0.8)
  const reversed = many.filter(({ kind }) => kind === 'noun').length
  expect(reversed / many.length).toBeGreaterThan(0.25)
  expect(reversed / many.length).toBeLessThan(0.4)
})

test('the first round shows the most useful ones before asking them twice', () => {
  const steps = plan()
  const first = TEXTS.slice(0, WORDS_PER_ROUND)
  for (const text of first) {
    const own = steps.filter(({ measure }) => measure.text === text)
    expect(own.map(({ kind }) => kind === 'look')).toEqual([true, false, false])
    const [one, two] = questionsOf(own)
    expect(one!.noun).not.toBe(two!.noun)
  }
  expect(steps).toHaveLength(3 * WORDS_PER_ROUND)
})

test('missed ones return, without being shown again', () => {
  const steps = plan(withAnswers({ ...known.answers, 条: [true, false] }))
  expect(steps.filter(({ measure }) => measure.text === '条')).toHaveLength(2)
  expect(steps.every(({ kind }) => kind !== 'look')).toBe(true)
})

test('nouns that the user has met come first', () => {
  const isOwn = ({ text }: { text: string }) => ['日记', '字典'].includes(text)
  const asked = questionsOf(planRound(withAnswers(), isOwn))
    .filter(({ measure }) => measure.text === '本')
    .map(({ noun }) => noun.text)
  expect(asked.toSorted()).toEqual(['字典', '日记'].toSorted())
})

test('a phrase names the usual measure word, and two right answers count as known', () => {
  const noun = MEASURE_WORDS.flatMap(({ nouns }) => nouns).find(
    ({ text }) => text === '裤子',
  )!
  expect(measureOf(noun).text).toBe('条')
  expect(phraseOf(noun)).toBe(
    '一|yi1|number 条|tiao2|measure word 裤子|ku4zi5|noun',
  )
  expect(countLearned(known)).toBe(TEXTS.length)
  expect(countLearned(withAnswers({ 条: [true, false] }))).toBe(0)
})
