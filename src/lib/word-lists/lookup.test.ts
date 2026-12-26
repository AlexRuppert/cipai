import { expect, test } from 'bun:test'
import { chooseEntries, lookUpAll } from './lookup'

const entry = (charText: string, pinyinText: string) => ({
  charText,
  pinyinText,
})

test('only answers about the words that were asked for are kept', () => {
  const answers = [
    entry('打篮球', 'da3lan2qiu2'),
    entry('篮球', 'lan2qiu2'),
    entry('打篮球', 'da3lan2qiu2'),
    entry('只有', ''),
    entry('这时候。', 'zhe4shi2hou5'),
    entry('了', 'le5'),
    entry('了', 'liao3'),
  ]
  expect(
    chooseEntries(['打籃球', '只有', '这时候', '了'], answers).map(
      ({ text, entries }) =>
        [text, ...entries.map((e) => e.pinyinText)].join(' '),
    ),
  ).toEqual([
    '打籃球 da3lan2qiu2', // asked in traditional characters
    '只有',
    '这时候 zhe4shi2hou5',
    '了 le5 liao3',
  ])
})

/** Six words, and a fake AI that knows all but the last. */
function setUp() {
  const asked: string[] = []
  const saved: string[] = []
  const progress = { done: 0, missed: 0 }
  const state = { savingWorks: true, isStopping: false, isGone: false }
  const steps = {
    ask: async (texts: string[]) => {
      asked.push(texts.join(''))
      return texts.filter((t) => t !== '六').map((t) => entry(t, 'ma1'))
    },
    save: async (found: { word: { charText: string } }[]) => {
      if (state.savingWorks)
        saved.push(...found.map(({ word }) => word.charText))
      return state.savingWorks
    },
    onProgress: (words: number, missed: number) => {
      progress.done += words
      progress.missed += missed
    },
    isStopping: () => state.isStopping,
    isGone: () => state.isGone,
  }
  const words = () => [...'一二三四五六'].map((charText) => ({ charText }))
  return { asked, saved, progress, state, steps, words }
}

test('words are asked for in small groups', async () => {
  const { asked, saved, progress, steps, words } = setUp()
  expect(await lookUpAll(words(), undefined, steps)).toBeUndefined()
  expect(asked).toEqual(['一二三四五', '六'])
  expect(saved.join('')).toBe('一二三四五')
  expect(progress).toEqual({ done: 6, missed: 1 })
})

test('an answer that could not be saved is not paid for again', async () => {
  const { asked, saved, progress, state, steps, words } = setUp()
  state.savingWorks = false
  const unsaved = await lookUpAll(words(), undefined, steps)
  expect(asked).toEqual(['一二三四五'])
  expect(progress.done).toBe(0)

  state.savingWorks = true
  expect(await lookUpAll(words(), unsaved, steps)).toBeUndefined()
  expect(asked).toEqual(['一二三四五', '六'])
  expect(saved.join('')).toBe('一二三四五')
  expect(progress.done).toBe(6)
})

test('stopping still saves the answer that is paid for', async () => {
  const { asked, saved, state, steps, words } = setUp()
  const ask = async (texts: string[]) => {
    state.isStopping = true
    return steps.ask(texts)
  }
  await lookUpAll(words(), undefined, { ...steps, ask })
  expect(asked).toHaveLength(1)
  expect(saved).toHaveLength(5)
})

test('nothing is saved for another user', async () => {
  const { saved, state, steps, words } = setUp()
  const ask = async (texts: string[]) => {
    state.isGone = true
    return steps.ask(texts)
  }
  await lookUpAll(words(), undefined, { ...steps, ask })
  expect(saved).toEqual([])
})
