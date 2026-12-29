import { sentencesWith } from '@/lib/reader/helped-text'
import { afterEach, beforeEach, expect, jest, mock, test } from 'bun:test'

let heard: string[] = []
let handlers: { onEnd: () => void; onStop: () => void }
mock.module('./tts', () => ({
  speak: (text: string, _rate: number, given: typeof handlers) => {
    heard.push(text)
    handlers = given
  },
  stopReading: () => {},
}))
// the player needs no component here, so its state can be plain values
const plain = <T>(value: T) => value
Object.assign(globalThis, { $state: Object.assign(plain, { raw: plain }) })

const text = '他来了，我走了。***。好！'
const options = { slow: false, pauses: false, parts: false }
async function createPlayer(chosen = {}) {
  const { TextPlayer } = await import('./text-player.svelte')
  return new TextPlayer({
    sentences: () => sentencesWith(text, new Map()),
    wordsIn: (range) => text.slice(...range).split(''),
    options: () => ({ ...options, ...chosen }),
  })
}
/** The voice has finished, and the pause after it is over. */
function finish() {
  handlers.onEnd()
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
  const player = await createPlayer()
  player.isRepeating = true
  player.play(0)
  finish()
  finish()
  player.isRepeating = false
  finish()
  expect(heard).toEqual([
    text.slice(0, 8),
    text.slice(0, 8),
    text.slice(0, 8),
    '好！',
  ])
})
