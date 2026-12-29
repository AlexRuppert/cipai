import { describe, report } from './report'
import type { Sound, SoundRequest } from './sounds'
import type { WorkerAnswer, WorkerRequest } from './worker'

/** The model needs nearly 800 MB, and starting it again takes about a second. */
const MAX_IDLE_MS = 5 * 60 * 1000
/** After this, something is wrong: a long part takes about seven seconds. */
const MAX_WAIT_MS = 30_000
/** Counts the starts that did not end. */
const STARTS_KEY = 'cipai.natural-voice.starts'
/** Closing the app during a start looks the same as a crash, but hardly happens twice. */
const MAX_LOST_STARTS = 2

const lostStarts = () => Number(localStorage.getItem(STARTS_KEY)) || 0

/** Whether iOS ended the app while the model started, because it ran out of memory. */
export const hasCrashed = () => lostStarts() >= MAX_LOST_STARTS
export const forgetCrashes = () => localStorage.removeItem(STARTS_KEY)

interface Waiting {
  resolve: (sound: Sound) => void
  reject: (error: Error) => void
}

let worker: Worker | null = null
let waiting = new Map<number, Waiting>()
let nextId = 0
let timer: ReturnType<typeof setTimeout> | undefined

export const isRunning = () => worker !== null

/** Gives the memory back. */
export function closeEngine(reason = 'The voice was closed') {
  clearTimeout(timer)
  if (!worker) return
  worker.terminate()
  worker = null
  forgetCrashes()
  const open = waiting
  waiting = new Map()
  for (const { reject } of open.values()) reject(new Error(reason))
}

function watch() {
  clearTimeout(timer)
  timer = setTimeout(
    () => closeEngine('The voice does not answer'),
    waiting.size ? MAX_WAIT_MS : MAX_IDLE_MS,
  )
}

/** Starts the model if it is not running, so that the first sound comes sooner. */
export function startEngine() {
  if (worker) return watch()
  localStorage.setItem(STARTS_KEY, String(lostStarts() + 1))
  const started = new Worker(new URL('./worker.ts', import.meta.url), {
    type: 'module',
  })
  worker = started
  started.onerror = (event) => {
    report('voice: worker failed', describe(event))
    if (worker === started) closeEngine('The voice did not start')
  }
  started.onmessage = ({ data }: MessageEvent<WorkerAnswer>) => {
    if (worker !== started) return
    if (data.type === 'ready') return forgetCrashes()
    if (data.type === 'error' && data.id === undefined)
      return closeEngine(data.text)
    const { id } = data as { id: number }
    const asked = waiting.get(id)
    waiting.delete(id)
    watch()
    if (data.type === 'sound') asked?.resolve(data.sound)
    else asked?.reject(new Error(data.text))
  }
  watch()
}

export function makeSound(request: SoundRequest): Promise<Sound> {
  startEngine()
  const id = nextId++
  return new Promise((resolve, reject) => {
    waiting.set(id, { resolve, reject })
    worker!.postMessage({ ...request, id } satisfies WorkerRequest)
    watch()
  })
}
