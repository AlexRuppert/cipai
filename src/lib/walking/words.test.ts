import { expect, it } from 'bun:test'
import { arrangeWords, HARD_KEY, hardKey, type Candidate } from './words'

const word = (phraseId: number, is: Partial<Candidate> = {}): Candidate => ({
  phraseId,
  isHard: false,
  isForgotten: false,
  isDue: false,
  isRecent: false,
  ...is,
})
const ids = (words: { phraseId: number }[]) =>
  words.map(({ phraseId }) => phraseId)
const NONE = new Set<number>()

const WORDS = [
  word(1),
  word(2, { isDue: true }),
  word(3),
  word(4, { isRecent: true }),
  word(5, { isHard: true, isRecent: true }),
  word(6, { isForgotten: true, isDue: true }),
]

it('mixes problems with due and recent words, and fills up with the others in their order', () => {
  const arranged = arrangeWords(WORDS, 'mixed', NONE)

  const isProblem = ({ reason }: { reason: string }) =>
    reason === 'hard' || reason === 'forgotten'
  expect(arranged.slice(0, 4).map(isProblem)).toEqual([
    true,
    false,
    true,
    false,
  ])
  expect(ids(arranged.slice(4))).toEqual([1, 3])
})

it('takes only the words of the chosen kind, with the reason for each', () => {
  const found = (kind: Parameters<typeof arrangeWords>[1]) =>
    Object.fromEntries(
      arrangeWords(WORDS, kind, NONE).map((w) => [w.phraseId, w.reason]),
    )

  expect(found('recent')).toEqual({ 4: 'recent', 5: 'hard' })
  expect(found('hard')).toEqual({ 5: 'hard' })
  expect(found('problems')).toEqual({ 5: 'hard', 6: 'forgotten' })
})

it('ends with the words of the round before', () => {
  const arranged = ids(arrangeWords(WORDS, 'mixed', new Set([5, 2])))

  expect(arranged.slice(-2).toSorted()).toEqual([2, 5])
})

it('has a key for each reading of a word', () => {
  const key = hardKey({ charText: '行', pinyinText: 'hang2' })
  expect(key).toBe('行|hang2')
  expect(key).toMatch(new RegExp(HARD_KEY))
})
