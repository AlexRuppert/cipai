import { expect, test } from 'bun:test'
import {
  grammarSentencesRequest,
  parseGrammarSentences,
  type AskedPoint,
} from './parseGrammarSentences'

const pointOf = (
  id: string,
  pattern: string,
  marked: Record<string, string>,
  count = 2,
): AskedPoint => ({
  entry: { id, title: `Title of ${id}`, pattern },
  text: {
    marked,
    examples: Object.keys(marked).map((zh) => ({ zh, en: '' })),
  },
  count,
})
const BA = pointOf('ba', '把 + object + verb + result/了', {
  '把门关上。': '把|ba3|把 门|men2|object 关|guan1|verb 上|shang4|result 。',
  '我把书看完了。':
    '我|wo3 把|ba3|把 书|shu1|object 看|kan4|verb 完|wan2|result 了|le5|了 。',
})
const WORDS = [
  ['我', 'wo3'],
  ['把', 'ba3', '把'],
  ['手机', 'shou3 ji1', 'object'],
  ['放', 'fang4', 'verb'],
  ['好', 'hao3', 'result'],
  ['了', 'le5', '了'],
  ['。', ''],
]
const GAP = {
  word: '把',
  wrong: [
    ['很', 'hen3'],
    ['在', 'zai4'],
    ['也', 'ye3'],
  ],
}
const GOOD = { point: 'ba', en: ' I put my phone away. ', words: WORDS, gap: GAP }
const READ = {
  point: 'ba',
  en: 'I put my phone away.',
  marked:
    '我|wo3 把|ba3|把 手机|shou3ji1|object 放|fang4|verb 好|hao3|result 了|le5|了 。',
  gap: { word: '把', wrong: ['很|hen3', '在|zai4', '也|ye3'] },
}
const parse = (...sentences: unknown[]) =>
  parseGrammarSentences({ sentences }, [BA])
/** The good sentence with another word at this place. */
const withWord = (index: number, word: unknown) => ({
  ...GOOD,
  words: WORDS.with(index, word as string[]),
})

test('sends the pattern, what is there already and the words of the user', () => {
  const request = grammarSentencesRequest(
    [BA],
    { known: ['我', '书'], knownWords: 200, knownCharacters: 300, learning: [] },
    [READ],
  )
  expect(request).toEqual({
    points: {
      ba: {
        pattern: BA.entry.pattern,
        title: 'Title of ba',
        parts: '把, object, verb, result, 了',
        example: BA.text.marked['把门关上。']!,
        not: '把门关上。 我把书看完了。 我把手机放好了。',
        count: 2,
      },
    },
    level: 'intermediate',
    known: '我 书',
  })
})

test('names the sentences of practice, so that none is paid for twice', () => {
  const practice = [{ zh: '请把灯打开。', en: 'Please turn on the light.' }]
  const { points } = grammarSentencesRequest(
    [{ ...BA, text: { ...BA.text, practice } }],
    { known: [], knownWords: 0, knownCharacters: 0, learning: [] },
  )
  expect(points.ba?.not).toBe('把门关上。 我把书看完了。 请把灯打开。')
})

test('reads a sentence with its parts and gap', () => {
  expect(parse(GOOD)).toEqual([READ])
})

test('drops what does not show the pattern or cannot be read', () => {
  const bad = [
    null,
    { ...GOOD, point: 'bei' },
    { ...GOOD, en: '' },
    { ...GOOD, words: 'no' },
    { ...GOOD, words: [...WORDS, ...WORDS, ...WORDS] },
    // 把 is not marked, a wrong word is, or a part is unknown
    withWord(1, ['把', 'ba3']),
    withWord(2, ['手机', 'shou3ji1', '把']),
    withWord(2, ['手机', 'shou3ji1', 'thing']),
    // too few syllables, no tone, and what the format cannot hold
    withWord(2, ['手机', 'shou3', 'object']),
    withWord(2, ['手机', 'shouji', 'object']),
    withWord(0, ['3', 'san1']),
    withWord(0, ['我 他', 'wo3ta1']),
  ]
  for (const sentence of bad) {
    expect(() => parse(sentence)).toThrow('unexpected format')
    expect(parse(sentence, GOOD)).toHaveLength(1)
  }
  for (const answer of [null, {}, { sentences: [] }])
    expect(() => parseGrammarSentences(answer, [BA])).toThrow()
})

test('keeps a sentence without an unfair gap', () => {
  const { gap: _, ...withoutGap } = READ
  const gaps = [
    undefined,
    { ...GAP, word: '手机' },
    { ...GAP, word: '被' },
    { ...GAP, wrong: GAP.wrong.slice(1) },
    { ...GAP, wrong: GAP.wrong.with(0, ['把', 'ba3']) },
    { ...GAP, wrong: GAP.wrong.with(0, ['。', '']) },
    // some speakers say it for 把
    { ...GAP, wrong: GAP.wrong.with(0, ['给', 'gei3']) },
  ]
  for (const gap of gaps) expect(parse({ ...GOOD, gap })).toEqual([withoutGap])
})

test('takes the first three wrong words that are fair', () => {
  const wrong = [['给', 'gei3'], ['把', 'ba3'], ...GAP.wrong, ['都', 'dou1']]
  expect(parse({ ...GOOD, gap: { ...GAP, wrong } })).toEqual([READ])
})

test('never gives more than asked, or what is there already', () => {
  const second = withWord(0, ['他', 'ta1'])
  const third = withWord(0, ['她', 'ta1'])
  expect(parse(GOOD, GOOD, second, third)).toHaveLength(2)
  expect(
    parseGrammarSentences({ sentences: [GOOD, second] }, [BA], [READ]),
  ).toHaveLength(1)
})

test('several words can be one part, and forms differ in each sentence', () => {
  const when = pointOf('de-shihou', 'sentence + 的时候', {
    '吃饭的时候': '吃饭|chi1fan4|sentence 的|de5|的时候 时候|shi2hou5|的时候',
  })
  const tall = pointOf('adjective-double', '高高的/漂漂亮亮的', {
    '高高的树': '高|gao1|高高的 高|gao1|高高的 的|de5|高高的 树|shu4',
  })
  const sentences = [
    {
      point: 'de-shihou',
      en: 'When I sleep',
      words: [
        ['睡觉', 'shui4jiao4', 'sentence'],
        ['的', 'de5', '的时候'],
        ['时候', 'shi2hou5', '的时候'],
      ],
      gap: { ...GAP, word: '的时候' },
    },
    {
      point: 'adjective-double',
      en: 'long hair',
      words: [
        ['长', 'chang2', '长长的'],
        ['长', 'chang2', '长长的'],
        ['的', 'de5', '长长的'],
        ['头发', 'tou2fa5'],
      ],
    },
  ]
  const read = parseGrammarSentences({ sentences }, [when, tall])
  expect(read.map(({ point }) => point)).toEqual([
    'de-shihou',
    'adjective-double',
  ])
  expect(read[0]!.gap?.word).toBe('的时候')
})
