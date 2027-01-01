import type { Place } from './voice-settings'
import { beforeEach, expect, mock, test } from 'bun:test'

let naturalPlaces: Place[]
let failures: number
let offered: Place[]
let natural: { signs: string; voice: string; rate: number }[]
let prepared: string[][]
/** Ends or breaks what the natural voice reads. */
let finish: (spokenMs: number | null) => void
let fail: (error: Error) => void
mock.module('@/stores/natural-voice', () => ({
  isNaturalIn: (place: Place) => naturalPlaces.includes(place),
  willBeNatural: async (place: Place) => naturalPlaces.includes(place),
  naturalVoiceChecked: Promise.resolve(),
  noteFailure: () => failures++,
  offerNaturalVoice: (place: Place) => offered.push(place),
}))
mock.module('@/stores/voice-settings', () => ({
  voiceSettings: { value: { naturalVoice: 'zf_001', deviceVoice: '' } },
}))
mock.module('@/lib/svelte.svelte', () => ({
  writable: <T>(value: T) => ({ value }),
}))
mock.module('./natural/voice', () => ({
  readNatural: (speech: (typeof natural)[0]) => {
    natural.push(speech)
    return new Promise((resolve, reject) => {
      finish = resolve
      fail = reject
    })
  },
  prepareNatural: (speeches: { signs: string }[]) =>
    prepared.push(speeches.map(({ signs }) => signs)),
  stopNatural: () => {},
}))

class FakeUtterance {
  onend = () => {}
  onerror = () => {}
  constructor(public text: string) {}
}
let device: FakeUtterance[]
const speechSynthesis = {
  getVoices: () => [{ name: 'Tingting', lang: 'zh-CN' }],
  speak: (utterance: FakeUtterance) => device.push(utterance),
  cancel: () => {},
}
Object.assign(globalThis, {
  window: { speechSynthesis },
  SpeechSynthesisUtterance: FakeUtterance,
})
const { hasChineseVoice, prepareReading, readAloud, speak, stopReading } =
  await import('./tts')

const HELLO = { text: '你好', pinyin: 'ni3hao3' }
let events: string[]
const handlers = {
  onEnd: (ms: number) => events.push(`end ${Math.round(ms)}`),
  onStop: () => events.push('stop'),
}

beforeEach(() => {
  naturalPlaces = ['reader']
  failures = 0
  offered = []
  natural = []
  prepared = []
  device = []
  events = []
  stopReading()
})

test('each place has its own voice', () => {
  readAloud({ ...HELLO, place: 'reader', rate: 0.6 })
  expect(natural).toMatchObject([{ signs: 'ㄋㄧ2ㄏㄠ3', rate: 0.6 }])
  expect(device).toHaveLength(0)
  readAloud({ ...HELLO, place: 'words' })
  expect(natural).toHaveLength(1)
  expect(device.map(({ text }) => text)).toEqual(['你好'])
  expect(offered).toEqual(['words'])
})

test('a reading can have a voice of its own', () => {
  readAloud({ ...HELLO, place: 'reader' })
  readAloud({ ...HELLO, place: 'reader', voice: 'zm_011' })
  expect(natural.map(({ voice }) => voice)).toEqual(['zf_001', 'zm_011'])
})

test('the device gets a single character as it is if only its words are known', () => {
  const words = [{ text: '主', pinyin: 'zhu3' }]
  readAloud({ text: '主', words, place: 'listening' })
  expect(device.map(({ text }) => text)).toEqual(['主'])
})

test('the device reads what has no known reading', () => {
  readAloud({ text: '你好', place: 'reader' })
  readAloud({
    text: '用iPhone',
    place: 'reader',
    words: [
      { text: '用', pinyin: 'yong4' },
      { text: 'iPhone', pinyin: '' },
    ],
  })
  expect(natural).toHaveLength(0)
  expect(device).toHaveLength(2)
})

test('says when the natural voice is done, with the time it was heard', async () => {
  speak({ ...HELLO, place: 'reader' }, handlers)
  finish(900)
  await Bun.sleep(0)
  expect(events).toEqual(['end 900'])
})

test('something else interrupts the natural voice', async () => {
  speak({ ...HELLO, place: 'reader' }, handlers)
  const first = finish
  readAloud({ ...HELLO, place: 'words' })
  first(null)
  await Bun.sleep(0)
  expect(events).toEqual(['stop'])
})

test('after stopping, nothing is told any more', async () => {
  speak({ ...HELLO, place: 'reader' }, handlers)
  stopReading()
  finish(900)
  await Bun.sleep(0)
  expect(events).toEqual([])
})

test('the device takes over if the natural voice fails', async () => {
  const warn = console.warn
  console.warn = () => {}
  speak({ ...HELLO, place: 'reader' }, handlers)
  fail(new Error('no memory'))
  await Bun.sleep(0)
  console.warn = warn
  expect(failures).toBe(1)
  expect(device).toHaveLength(1)
  expect(events).toEqual([])
  device[0]!.onend()
  expect(events[0]).toStartWith('end')
})

test('prepares only what the natural voice will read', async () => {
  void prepareReading([{ ...HELLO, place: 'reader' }])
  await prepareReading([
    { ...HELLO, place: 'reader' },
    { ...HELLO, place: 'words' },
    { text: '好', pinyin: 'hao3', place: 'reader' },
  ])
  expect(prepared).toEqual([['ㄋㄧ2ㄏㄠ3', 'ㄏㄠ3']])
})

test('the natural voice is enough to hear Chinese', async () => {
  speechSynthesis.getVoices = () => []
  expect(await hasChineseVoice('reader')).toBe(true)
})
