import { expect, test } from 'bun:test'
import { joinWords } from '../grammar/grammar'
import {
  isInOrder,
  planTextRound,
  type PreparedSentence,
  type TextWord,
} from './after-reading'

const entry = (
  charText: string,
  changes: Partial<TextWord> = {},
): TextWord => ({
  id: charText.codePointAt(0)!,
  charText,
  rank: 1000,
  level: null,
  isKnown: true,
  definitions: [charText],
  partsOfSpeech: ['noun'],
  ...changes,
})

/** Words separated by spaces, parts by "/". */
function sentence(
  marked: string,
  changes: Record<string, Partial<TextWord>> = {},
): PreparedSentence {
  const parts = marked.split('/').map((part) => part.trim())
  const pieces = parts.flatMap((part) =>
    part
      .split(' ')
      .map((text) =>
        /\p{Script=Han}/u.test(text)
          ? { text, pinyin: 'x', entry: entry(text, changes[text]) }
          : { text, pinyin: '' },
      ),
  )
  return {
    text: pieces.map(({ text }) => text).join(''),
    translation: 'English',
    parts: parts.map((part) => ({
      text: part.replaceAll(' ', '').replace(/[，。]$/, ''),
      meaning: 'm',
    })),
    pieces,
  }
}

const TEXT = [
  sentence('昨天 / 小王 / 去 图书馆 。', { 图书馆: { isKnown: false } }),
  sentence('他 / 借 了 / 三本 书 。'),
  sentence('朋友 / 在 咖啡店 / 等 他 。'),
  sentence('好 。'),
]

test('a round has both kinds, each sentence once and in the order of the text', () => {
  for (let i = 0; i < 100; i++) {
    const round = planTextRound(TEXT, { canHear: true })
    expect(round).toHaveLength(3)
    expect(round.map(({ sentence }) => sentence)).toEqual(TEXT.slice(0, 3))
    expect(new Set(round.map(({ kind }) => kind)).size).toBe(2)
  }
})

test('without a voice, there are only gaps', () => {
  const round = planTextRound(TEXT, { canHear: false })
  expect(round.map(({ kind }) => kind)).toEqual(['gap', 'gap', 'gap'])
})

test('the parts are mixed, without the punctuation that tells the last one', () => {
  for (let i = 0; i < 50; i++)
    for (const question of planTextRound(TEXT, { canHear: true })) {
      if (question.kind !== 'order') continue
      const { groups, tiles } = question
      expect(isInOrder(question, groups)).toBe(true)
      expect(isInOrder(question, tiles)).toBe(false)
      expect(isInOrder(question, groups.slice(1))).toBe(false)
      expect(tiles.every(({ after }) => !after)).toBe(true)
      expect(groups.at(-1)!.after).toBe('。')
      expect(tiles).toHaveLength(3)
    }
})

test('the gap is a word in learning, and the others do not fit', () => {
  for (let i = 0; i < 50; i++) {
    const [question] = planTextRound(TEXT, { canHear: false })
    if (question?.kind !== 'gap') throw new Error('no gap')
    expect(question.right).toBe('图书馆')
    expect(joinWords(question.groups[question.gap]!.words)).toBe('图书馆')
    const options = question.options.map(({ text }) => text)
    expect(new Set(options).size).toBe(4)
    expect(options).toContain('图书馆')
    for (const option of options)
      if (option !== '图书馆')
        expect(question.sentence.text).not.toContain(option)
  }
})

test('words with the same meaning or that are everywhere are no choice', () => {
  const same = { definitions: ['library'] }
  const text = [
    sentence('去 图书馆 。', { 去: { rank: 5 }, 图书馆: same }),
    sentence('书馆 / 很 / 大 。', { 书馆: same, 很: { rank: 5 } }),
    sentence('老师 / 说 / 学生 。', { 说: { rank: 6 } }),
  ]
  for (let i = 0; i < 50; i++) {
    const [question] = planTextRound(text, { canHear: false })
    if (question?.kind !== 'gap') throw new Error('no gap')
    expect(question.options.map(({ text }) => text).sort()).toEqual(
      ['图书馆', '大', '学生', '老师'].sort(),
    )
  }
})
