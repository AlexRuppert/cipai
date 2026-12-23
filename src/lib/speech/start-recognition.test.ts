import { afterAll, beforeAll, expect, it, mock } from 'bun:test'

mock.module('@/components/Toaster.svelte', () => ({
  toaster: { error: () => {} },
}))

class FakeRecognition extends EventTarget {
  onerror: ((event: { error: string }) => void) | null = null
  stop() {}
  start() {
    this.onerror?.({ error: 'service-not-allowed' })
    this.dispatchEvent(new Event('end'))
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
