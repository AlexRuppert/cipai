import { expect, test } from 'bun:test'
import { nextSteps, type SessionEnd } from './next-steps'

const end = (state: Partial<SessionEnd>) => {
  const { text, steps, main } = nextSteps({
    hasFailed: false,
    isPractice: false,
    isLearning: false,
    isLimited: false,
    isEmpty: false,
    waiting: 0,
    newWords: 0,
    days: 0,
    dueOverall: 0,
    toPractice: 0,
    wellKnown: 0,
    mixUps: 0,
    ...state,
  })
  return [text, ...steps.map(({ kind }) => (kind === main ? `*${kind}` : kind))]
}

test('a session with all words', () => {
  expect(end({ waiting: 4 })).toEqual(['Still due: 4', '*session', 'library'])
  expect(end({})).toEqual(['Nothing is due now.', 'ahead', 'mixed', '*library'])
  expect(end({ days: 2 })).toEqual([
    'Nothing is due in the next 2 days.',
    'mixed',
    '*library',
  ])
  expect(end({ hasFailed: true, waiting: 4 })).toEqual([
    'What is due could not be loaded.',
    '*retry',
    'library',
  ])
})

test('mix-ups are offered once nothing is due', () => {
  expect(end({ mixUps: 2, days: 2 })).toEqual([
    'Nothing is due in the next 2 days.',
    'untangle',
    'mixed',
    '*library',
  ])
  expect(end({ mixUps: 2, waiting: 4 })).not.toContain('untangle')
  expect(end({ mixUps: 2, isPractice: true })).not.toContain('untangle')
})

test('a limited session tells the chosen words from all', () => {
  expect(end({ isLimited: true, waiting: 3, dueOverall: 12 })).toEqual([
    'Still due: 3 in these words, 12 in all words',
    '*session',
    'all',
    'library',
  ])
  expect(end({ isLimited: true, dueOverall: 9 })).toEqual([
    'Nothing is due now in these words. Due in all words: 9',
    '*all',
    'library',
  ])
  expect(end({ isLimited: true, waiting: 3, dueOverall: 3 })).toEqual([
    'Still due: 3 in these words, 3 in all words',
    '*session',
    'library',
  ])
  expect(end({ isLimited: true })[0]).toBe('Nothing is due now in these words.')
})

test('new words that wait can be learned on their own', () => {
  expect(end({ waiting: 8, newWords: 5 })).toEqual([
    'Still due: 8',
    '*session',
    'learn',
    'library',
  ])
  const learning = { isLearning: true, isLimited: true }
  expect(end({ ...learning, waiting: 4, newWords: 4, dueOverall: 12 })).toEqual(
    ['New words left: 4', '*session', 'all', 'library'],
  )
  expect(end({ ...learning, dueOverall: 8 })).toEqual([
    'These were all new words. Due in all words: 8',
    '*all',
    'search',
    'library',
  ])
  expect(end({ ...learning, isEmpty: true })).toEqual([
    'There are no new words to learn.',
    '*search',
    'library',
  ])
})

test('an empty library leads to the search', () => {
  expect(end({ hasNoWords: true })).toEqual([
    'You have no words to review.',
    '*search',
  ])
  expect(end({ hasNoWords: true, hasFailed: true })).toContain('*retry')
})

test('practice is offered only if there are words for it', () => {
  expect(end({ toPractice: 2 })).toEqual([
    'Nothing is due now.',
    'ahead',
    'practice',
    'mixed',
    '*library',
  ])
  // what is due comes first
  expect(end({ toPractice: 2, waiting: 4 })).not.toContain('practice')
  expect(end({ isPractice: true, toPractice: 2 })).toEqual([
    'Left to practice: 2 words',
    '*practice',
    'library',
  ])
  expect(end({ isPractice: true })).toEqual([
    'That was all there is to practice.',
    '*library',
  ])
  expect(end({ isPractice: true, isEmpty: true })[0]).toStartWith(
    'Nothing to practice now.',
  )
})

test('well-known words are a choice, but never the main one', () => {
  expect(end({ waiting: 4, wellKnown: 3 })).toEqual([
    'Still due: 4',
    '*session',
    'well-known',
    'library',
  ])
  expect(end({ wellKnown: 3 })).toEqual([
    'Nothing is due now.',
    'well-known',
    'ahead',
    'mixed',
    '*library',
  ])
  expect(end({ hasFailed: true, wellKnown: 3 })).not.toContain('well-known')
  expect(end({ isPractice: true, wellKnown: 3 })).not.toContain('well-known')
})

test('mixed practice comes once nothing is due', () => {
  expect(end({ waiting: 4 })).not.toContain('mixed')
  expect(end({ isLimited: true, dueOverall: 9 })).not.toContain('mixed')
  expect(end({ isLimited: true })).toContain('mixed')
  expect(end({ isPractice: true })).not.toContain('mixed')
  expect(end({ hasFailed: true })).not.toContain('mixed')
  expect(end({ hasNoWords: true })).not.toContain('mixed')
})
