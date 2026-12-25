import { expect, test } from 'bun:test'
import { characterAidRequest, levelOf, memoryAidRequest, parseMemoryAid } from './parseMemoryAid'

const word = {
  charText: '休息',
  pinyinText: 'xiu1xi5',
  definitions: ['to rest', 'rest', 'break', 'fourth'],
}
const part = (char: string, definition: string) => ({ char, definition })
const entries = [
  {
    char: '休',
    decompositionTree: {
      children: [part('亻', 'person; human'), part('木', '')],
    },
  },
  { char: '息', decompositionTree: { children: [part('自', 'self')] } },
]

test('links known characters to a word and explains the others by their parts', () => {
  const known = new Map([['息', [{ pinyin: 'xi1', word: '消息' }]]])
  expect(memoryAidRequest(word, known, entries)).toEqual({
    word: '休息',
    pinyin: 'xiu1xi5',
    meanings: ['to rest', 'rest', 'break'],
    level: 'beginner',
    chars: [
      { char: '休', parts: ['亻 person; human', '木'] },
      { char: '息', knownFrom: '消息' },
    ],
  })
})

test('a character known with another reading or only from this word is not known', () => {
  const known = new Map([
    ['休', [{ pinyin: 'xiu1', word: '休息' }]],
    ['息', [{ pinyin: 'ba4', word: '消息' }]],
  ])
  expect(memoryAidRequest(word, known, []).chars).toEqual([
    { char: '休' },
    { char: '息' },
  ])
})

test('sends the last suggestion only for another one', () => {
  expect(memoryAidRequest(word, new Map(), [], 'old')).toMatchObject({
    not: 'old',
  })
  expect(memoryAidRequest(word, new Map(), [])).not.toHaveProperty('not')
})

test('a single character known by itself needs no parts and no link', () => {
  const known = new Map([['休', [{ pinyin: 'xiu1', word: '休' }]]])
  expect(memoryAidRequest(word, known, entries).chars[0]).toEqual({
    char: '休',
    knownFrom: '休',
  })
})

test.each([
  [0, 'beginner'],
  [150, 'intermediate'],
  [800, 'advanced'],
])('with %i known characters the level is %s', (count, level) => {
  expect(levelOf(count)).toBe(level)
})

test('an aid is one line without the mark', () => {
  expect(parseMemoryAid({ aid: ' 🤖 A person\n leans. ' })).toBe(
    'A person leans.',
  )
})

test.each([[null], ['x'], [{}], [{ aid: ' ' }], [{ aid: '🤖' }], [{ aid: 'a'.repeat(201) }]])(
  'rejects %j',
  (response) => {
    expect(() => parseMemoryAid(response)).toThrow('unexpected format')
  },
)

test('a character is asked for with the sound and meaning of its parts', () => {
  const character = {
    char: '请',
    pinyin: 'qing3',
    definitions: ['to ask'],
    decompositionTree: {
      children: [
        {
          char: '讠',
          pinyin: 'yan2',
          definition: '"speech" radical in Chinese characters (Kangxi radical 149)',
        },
        { char: '龶', pinyin: '', definition: '' },
      ],
    },
  }
  const request = {
    char: '请',
    pinyin: 'qing3',
    meanings: ['to ask'],
    parts: [{ part: '讠', pinyin: 'yan2', meaning: 'speech' }, { part: '龶' }],
  }
  expect(characterAidRequest(character)).toEqual(request)
  expect(characterAidRequest(character, 'old')).toEqual({ ...request, not: 'old' })
})
