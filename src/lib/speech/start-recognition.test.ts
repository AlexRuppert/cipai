import { afterAll, beforeAll, expect, it, mock } from 'bun:test'

mock.module('@/components/Toaster.svelte', () => ({
  toaster: { error: () => {} },
}))

let stops = 0
let isRefused = true
const started: FakeRecognition[] = []

class FakeRecognition extends EventTarget {
  onerror: ((event: { error: string }) => void) | null = null
  stop() {
    stops += 1
  }
  start() {
    started.push(this)
    if (!isRefused) return
    this.fail('service-not-allowed')
  }
  /** As browsers do, it also reports the end. */
  fail(error: string) {
    this.onerror?.({ error })
    this.dispatchEvent(new Event('end'))
  }
  hear(transcript: string) {
    const results = [[{ transcript, confidence: 1 }]]
    this.dispatchEvent(Object.assign(new Event('result'), { results }))
  }
}

const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window')

beforeAll(() => {
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      webkitSpeechRecognition: FakeRecognition,
      location: { origin: 'http://localhost' },
    },
  })
})

afterAll(() => {
  if (originalWindow) {
    Object.defineProperty(globalThis, 'window', originalWindow)
  } else {
    Reflect.deleteProperty(globalThis, 'window')
  }
})

it('passes on why the browser refused to listen', async () => {
  const { startRecognition } = await import('@/lib/speech/speech-recognition')
  const errors: string[] = []

  startRecognition(
    'id',
    () => {},
    () => {},
    () => {},
    () => {},
    (error) => errors.push(error),
  )

  expect(errors).toEqual(['service-not-allowed'])
})

it('is stopped only by the button that started it', async () => {
  const { startRecognition, stopRecognition } =
    await import('@/lib/speech/speech-recognition')
  startRecognition(
    'one',
    () => {},
    () => {},
    () => {},
  )
  stops = 0

  stopRecognition('other')
  expect(stops).toBe(0)
  stopRecognition('one')
  expect(stops).toBe(1)
})

async function startListening() {
  const { listen } = await import('@/lib/speech/listen')
  const log: unknown[] = []
  const recording = listen('test', 1000, {
    onStart: () => {},
    onEnd: (heard) => log.push(heard?.transcript ?? null),
    onError: (error) => log.push(error),
  })
  return { log, recording }
}

it('tells a refusal once, although the browser also reports the end', async () => {
  isRefused = true
  const { log } = await startListening()
  expect(log).toEqual(['service-not-allowed'])
})

it('stops listening after the first thing it understood', async () => {
  isRefused = false
  const { log } = await startListening()
  stops = 0
  started.at(-1)!.hear('你好')
  expect(stops).toBe(1)
  expect(log).toEqual([])
  started.at(-1)!.dispatchEvent(new Event('end'))
  started.at(-1)!.dispatchEvent(new Event('end'))
  expect(log).toEqual(['你好'])
})

it('does not take silence for an error', async () => {
  isRefused = false
  const { log } = await startListening()
  started.at(-1)!.fail('no-speech')
  expect(log).toEqual([null])
})

it('tells nothing after it was cancelled', async () => {
  isRefused = false
  const { log, recording } = await startListening()
  recording.cancel()
  started.at(-1)!.hear('你好')
  started.at(-1)!.dispatchEvent(new Event('end'))
  expect(log).toEqual([])
})
