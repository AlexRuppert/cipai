import { sentencesWith } from '@/lib/reader/helped-text'
import type { PlaybackOptions } from '@/lib/reader/playback'
import { afterEach, beforeEach, expect, jest, mock, test } from 'bun:test'

let heard: string[] = []
/** The texts that were prepared last. */
let prepared: string[] = []
let handlers: { onEnd: (spokenMs: number) => void; onStop: () => void }
mock.module('./tts', () => ({
  speak: ({ text }: { text: string }, given: typeof handlers) => {
    heard.push(text)
    handlers = given
  },
  prepareReading: (readings: { text: string }[]) => {
    prepared = readings.map(({ text }) => text)
  },
  stopReading: () => {},
}))
// the player needs no component here, so its state can be plain values
const plain = <T>(value: T) => value
Object.assign(globalThis, { $state: Object.assign(plain, { raw: plain }) })

const text = '他来了，我走了。***。好！'
const first = text.slice(0, 8)
const options = { slow: false, afterSentence: 'go', parts: false }
async function createPlayer(chosen = {}) {
  const { TextPlayer } = await import('./text-player.svelte')
  return new TextPlayer({
    sentences: () => sentencesWith(text, new Map()),
    wordsIn: (range) =>
      text
        .slice(...range)
        .split('')
        .map((char) => ({ text: char, pinyin: '' })),
    options: () => ({ ...options, ...chosen }) as PlaybackOptions,
  })
}
/** The voice has finished, and the pause after it is over. */
function finish() {
  handlers.onEnd(1000)
  jest.runAllTimers()
}

beforeEach(() => {
  heard = []
  jest.useFakeTimers()
})
afterEach(() => void jest.useRealTimers())

test('reads one Chinese sentence after the other and then stops', async () => {
  const player = await createPlayer()
  player.play(0)
  expect(player.range).toEqual([0, 8])
  finish()
  finish()
  expect(heard).toEqual(['他来了，我走了。', '好！'])
  expect(player.isPlaying).toBe(false)
  player.skip(-1)
  expect(player.position).toBe(0)
  expect(heard).toHaveLength(2)
})

test('prepares what comes next', async () => {
  const player = await createPlayer()
  player.prepare(0)
  expect(prepared).toEqual(['他来了，我走了。', '好！'])
  player.play(0)
  expect(prepared).toEqual(['好！'])
  const withParts = await createPlayer({ parts: true })
  withParts.play(0)
  expect(prepared).toEqual(['我走了。', '他来了，我走了。', '好！'])
})

test('reads the parts and then the sentence', async () => {
  const player = await createPlayer({ parts: true })
  player.play(0)
  finish()
  finish()
  expect(heard).toEqual(['他来了，', '我走了。', '他来了，我走了。'])
})

test('goes on where it was paused, also when something else was read', async () => {
  const player = await createPlayer({ parts: true })
  player.play(0)
  finish()
  handlers.onStop()
  expect(player.isPlaying).toBe(false)
  player.play()
  expect(heard).toEqual(['他来了，', '我走了。', '我走了。'])
})

test('repeats a sentence until that is turned off', async () => {
  const chosen = { afterSentence: 'repeat' }
  const player = await createPlayer(chosen)
  player.play(0)
  finish()
  finish()
  chosen.afterSentence = 'go'
  finish()
  expect(heard).toEqual([
    text.slice(0, 8),
    text.slice(0, 8),
    text.slice(0, 8),
    '好！',
  ])
})

test('stops after each sentence, and play goes on with the next one', async () => {
  const player = await createPlayer({ afterSentence: 'stop' })
  player.play(0)
  finish()
  expect(player.isPlaying).toBe(false)
  expect(player.position).toBe(0)
  player.play()
  expect(heard).toEqual([first, '好！'])
  finish()
  // there is no next one
  player.play()
  expect(heard).toEqual([first, '好！', '好！'])
})

test('hears the sentence again or goes on with the arrow after it stopped', async () => {
  const player = await createPlayer({ afterSentence: 'stop' })
  player.play(0)
  finish()
  player.again()
  expect(player.isPlaying).toBe(true)
  finish()
  player.skip(1)
  expect(player.isPlaying).toBe(true)
  expect(heard).toEqual([first, first, '好！'])
})

test('stops after the last part, and a pause before it goes on there', async () => {
  const player = await createPlayer({ afterSentence: 'stop', parts: true })
  player.play(0)
  finish()
  player.pause()
  player.play()
  finish()
  expect(player.isPlaying).toBe(true)
  finish()
  expect(player.isPlaying).toBe(false)
  expect(heard).toEqual(['他来了，', '我走了。', '我走了。', first])
})

test('moves silently to the sentence of a tapped word', async () => {
  const player = await createPlayer({ afterSentence: 'stop' })
  player.play(0)
  finish()
  // within the sentence that was read, it still goes on with the next one
  player.moveTo(2)
  expect(player.isDone).toBe(true)
  const last = text.indexOf('好')
  player.moveTo(last)
  expect(player.position).toBe(last)
  player.moveTo(2)
  expect(heard).toEqual([first])
  player.play()
  expect(heard).toEqual([first, first])
})
