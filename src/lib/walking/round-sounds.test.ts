import { expect, it } from 'bun:test'
import { SAMPLE_RATE } from '../speech/natural/model'
import type { SoundRequest } from '../speech/natural/sounds'
import { ENGLISH_VOICE } from '../speech/natural/voices'
import { sentenceItem, wordItem, type Item } from './items'
import { RoundSounds } from './round-sounds'

const second = new Int16Array(SAMPLE_RATE)
const item = (signs: string): Item => [
  { signs, voice: 'zf_001', pause: () => 1 },
]
const settle = () => new Promise((resolve) => setTimeout(resolve))

/** Creates sounds only when the test says so. */
function createSounds(items: Item[], first?: number) {
  const asked: string[] = []
  const progress: [created: number, wanted: number][] = []
  const failures: unknown[] = []
  /** By their signs. */
  const kept = new Set<string>()
  let answer: ((sound: Int16Array<ArrayBuffer> | Error) => void) | undefined
  const sounds = new RoundSounds(
    items,
    {
      makeSound: ({ signs }: SoundRequest) => {
        asked.push(signs)
        return new Promise((resolve, reject) => {
          answer = (sound) =>
            sound instanceof Error ? reject(sound) : resolve(sound)
        })
      },
      findKept: async ({ signs }) => (kept.has(signs) ? second : undefined),
      onProgress: (...now) => progress.push(now),
      beforeRetry: async () => {},
      onFail: (error) => failures.push(error),
    },
    first,
  )
  const reply = async (sound: Int16Array<ArrayBuffer> | Error = second) => {
    answer!(sound)
    await settle()
  }
  return { sounds, asked, progress, failures, kept, reply }
}

it('has the first item while the others are still created', async () => {
  const { sounds, asked, progress, reply } = createSounds([
    item('a'),
    item('b'),
  ])
  sounds.moveTo(0)
  const first = sounds.get(0, 0)
  await reply()

  expect(await first).toEqual([{ sound: second, pause: 1 }])
  expect(asked).toEqual(['a', 'b'])
  expect(progress.at(-1)).toEqual([1, 2])
  await reply()
  expect(progress.at(-1)).toEqual([2, 2])
})

it('has the beginning of an item while its end is still created', async () => {
  const { sounds, progress, reply } = createSounds([
    [...item('word'), ...item('meaning')],
  ])
  sounds.moveTo(0)
  const word = sounds.get(0, 0)
  await reply()

  expect(await word).toHaveLength(1)
  expect(sounds.has(0, 0)).toBe(true)
  expect(sounds.has(0, 1)).toBe(false)
  expect(progress.at(-1)).toEqual([0.5, 1])
  await reply()
  expect(progress.at(-1)).toEqual([1, 1])
  expect(await sounds.get(0, 1)).toHaveLength(1)
  expect(await sounds.get(0, 2)).toBe(null)
})

it('creates first what the user skipped to', async () => {
  const { sounds, asked, reply } = createSounds(['a', 'b', 'c', 'd'].map(item))
  sounds.moveTo(2)
  const third = sounds.get(2, 0)
  await reply() // it had begun with a
  await reply()

  expect(asked.slice(0, 2)).toEqual(['a', 'c'])
  expect(await third).toHaveLength(1)
})

it('begins in the middle, and goes back to what was not created', async () => {
  const { sounds, asked, progress, reply } = createSounds(
    ['a', 'b', 'c', 'd'].map(item),
    2,
  )
  await reply()
  await reply()
  expect(asked).toEqual(['c', 'd'])
  expect(progress.at(-1)).toEqual([4, 4])

  sounds.moveTo(0)
  expect(progress.at(-1)).toEqual([0, 4])
  const first = sounds.get(0, 0)
  await reply()
  expect(await first).toHaveLength(1)
  await reply()
  expect(asked.slice(0, 4)).toEqual(['c', 'd', 'a', 'b'])
  expect(progress.at(-1)).toEqual([4, 4])
})

it('plays what is kept right after a jump, while another sound is still created', async () => {
  const { sounds, asked, kept, reply } = createSounds(
    [[...item('a'), ...item('b')], item('c')],
    1,
  )
  kept.add('a')
  sounds.moveTo(0)
  const first = sounds.get(0, 0)
  await settle()
  expect(asked).toEqual(['c'])
  expect(sounds.has(0, 0)).toBe(true)
  expect(await first).toHaveLength(1)

  await reply()
  expect(asked).toEqual(['c', 'b'])
  await reply()
  expect(sounds.has(0, 1)).toBe(true)
})

it('creates a long text in portions, so that the model does not start for each sentence', async () => {
  const { sounds, asked, progress, reply } = createSounds(
    Array.from({ length: 100 }, (_, i) => item(String(i))),
  )
  for (let i = 0; i < 40; i++) await reply()
  expect(progress.at(-1)).toEqual([40, 40])
  sounds.moveTo(20)
  await settle()
  expect(asked).toHaveLength(40)
  sounds.moveTo(26)
  await settle()
  expect(asked).toHaveLength(41)
  expect(progress.at(-1)).toEqual([40, 66])
})

it('tries again, but not for ever', async () => {
  const { asked, failures, reply } = createSounds([item('a')])
  await reply(new Error('closed'))
  expect(asked).toEqual(['a', 'a'])
  expect(failures).toEqual([])
  await reply(new Error('closed'))
  await reply(new Error('closed'))
  expect(failures).toHaveLength(1)
  expect(asked).toHaveLength(3)
})

it('reads a word with its meaning and sentence, and a text with its translation or twice', () => {
  const heard = (parts: Item) =>
    parts.map(({ signs, voice, pause }) => [signs, voice, pause(2)])
  const word = {
    id: 1,
    charText: '走',
    pinyinText: 'zou3',
    meaning: 'to walk',
    reason: 'due' as const,
  }
  const sentence = { start: 0, text: '走。', translation: null }

  expect(
    heard(
      wordItem(
        { ...word, signs: { word: 'w', meaning: 'm', sentence: 's' } },
        'zf_001',
      ),
    ),
  ).toEqual([
    ['w', 'zf_001', 4],
    ['m', ENGLISH_VOICE, 0.8],
    ['s', 'zf_001', 1.5],
  ])
  expect(
    heard(
      sentenceItem(
        { ...sentence, signs: { text: 't', translation: 'e' } },
        'zf_001',
      ),
    ),
  ).toEqual([
    ['t', 'zf_001', 3.5],
    ['e', ENGLISH_VOICE, 1.5],
  ])
  expect(
    heard(
      sentenceItem(
        { ...sentence, signs: { text: 't', translation: null } },
        'zf_001',
      ),
    ).map(([signs]) => signs),
  ).toEqual(['t', 't'])
})
