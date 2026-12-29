import { expect, test } from 'bun:test'
import { keyOf, Sounds, type Sound } from './sounds'

const request = (signs: string) => ({ signs, voice: 'a', speed: 1 })

function setUp() {
  const made: string[] = []
  const kept = new Map<string, Sound>()
  /** Ends what is being created. */
  let finish: (error?: Error) => void = () => {}
  const sounds = new Sounds({
    make: ({ signs }) => {
      made.push(signs)
      return new Promise((resolve, reject) => {
        finish = (error) =>
          error ? reject(error) : resolve(new Int16Array([signs.length]))
      })
    },
    kept: {
      read: async (key) => kept.get(key),
      write: (key, sound) => void kept.set(key, sound),
    },
  })
  return {
    sounds,
    made,
    kept,
    next: async (error?: Error) => {
      await Bun.sleep(0)
      finish(error)
      await Bun.sleep(0)
    },
  }
}

test('creates a sound once and keeps it for the next visit', async () => {
  const { sounds, made, kept, next } = setUp()
  const [first, second] = [sounds.get(request('ab')), sounds.get(request('ab'))]
  await next()
  expect(await first).toEqual(new Int16Array([2]))
  expect(await second).toBe(await first)
  expect(made).toEqual(['ab'])
  expect([...kept.keys()]).toEqual([keyOf(request('ab'))])

  const later = setUp()
  later.kept.set(keyOf(request('ab')), new Int16Array([9]))
  expect(await later.sounds.get(request('ab'))).toEqual(new Int16Array([9]))
  expect(later.made).toEqual([])
})

test('what the user waits for comes before what may be needed', async () => {
  const { sounds, made, next } = setUp()
  sounds.prepare(['1', '2', '3'].map(request))
  await Bun.sleep(0)
  const wanted = sounds.get(request('now'))
  await next()
  await next()
  await wanted
  await next()
  expect(made).toEqual(['1', 'now', '2', '3'])
})

test('starts nothing early while the user waits for an answer', async () => {
  const { sounds, made, next } = setUp()
  const wanted = sounds.get(request('now'))
  sounds.prepare([request('1')])
  await next()
  await wanted
  expect(made[0]).toBe('now')
})

test('a prepared sound is not created again', async () => {
  const { sounds, made, next } = setUp()
  sounds.prepare([request('1')])
  await Bun.sleep(0)
  const wanted = sounds.get(request('1'))
  await next()
  await wanted
  expect(made).toEqual(['1'])
})

test('forgets what was wanted before', async () => {
  const { sounds, made, next } = setUp()
  sounds.prepare(['1', '2'].map(request))
  sounds.prepare([request('3')])
  await next()
  await next()
  expect(made).toEqual(['1', '3'])
})

test('nobody waits for the sounds of an earlier tap', async () => {
  const { sounds, made, next } = setUp()
  const first = sounds.get(request('1'))
  const second = sounds.get(request('2'))
  await Bun.sleep(0)
  sounds.forgetWaiting()
  expect(second).rejects.toThrow('No longer needed')
  await next()
  await first
  expect(made).toEqual(['1'])
})

test('tries again after a failure', async () => {
  const { sounds, made, next } = setUp()
  const failed = sounds.get(request('1'))
  expect(failed).rejects.toThrow('broken')
  await next(new Error('broken'))
  const again = sounds.get(request('1'))
  await next()
  await again
  expect(made).toEqual(['1', '1'])
})

test('stops preparing after a failure', async () => {
  const { sounds, made, next } = setUp()
  sounds.prepare(['1', '2'].map(request))
  await next(new Error('closed'))
  expect(made).toEqual(['1'])
})
