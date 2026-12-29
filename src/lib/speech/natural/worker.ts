// Runs the voice model Kokoro. In a worker, because the page would stand still meanwhile.
import runtimeUrl from 'onnxruntime-web/wasm?url'
import programUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url'
import type * as Runtime from 'onnxruntime-web/wasm'
import { readModel, readRuntime, readStyle, readVocabulary } from './files'
import { describe, report, reportErrors } from './report'
import type { SoundRequest } from './sounds'
import type { NaturalVoice } from './voices'

const STYLE_SIZE = 256
const MAX_SIGNS = 509
const MAX_THREADS = 4

export type WorkerRequest = SoundRequest & { id: number }
export type WorkerAnswer =
  | { type: 'ready' }
  | { type: 'sound'; id: number; sound: Int16Array<ArrayBuffer> }
  /** Without a number, the model did not start. */
  | { type: 'error'; id?: number; text: string }

const answer = (message: WorkerAnswer, transfer: Transferable[] = []) =>
  self.postMessage(message, { transfer })

if (import.meta.env.DEV) reportErrors('voice')

async function start() {
  const began = performance.now()
  // As a file of its own, because it starts itself again for each thread. Its names are those of the package.
  const [ort, program, vocabulary, model] = await Promise.all([
    import(/* @vite-ignore */ runtimeUrl) as Promise<typeof Runtime>,
    readRuntime(new URL(programUrl, self.location.href).href),
    readVocabulary(),
    readModel(),
  ])
  const loaded = performance.now()
  // more than one needs the headers for an isolated page
  const threads = self.crossOriginIsolated
    ? Math.min(MAX_THREADS, navigator.hardwareConcurrency)
    : 1
  ort.env.wasm.numThreads = threads
  ort.env.wasm.wasmBinary = program
  const session = await ort.InferenceSession.create(model, {
    executionProviders: ['wasm'],
    logSeverityLevel: 3, // only errors
  })
  report('voice: started', {
    threads,
    loadMs: Math.round(loaded - began),
    startMs: Math.round(performance.now() - loaded),
  })
  answer({ type: 'ready' })
  return { ort, session, vocabulary }
}

const styles = new Map<string, Promise<Float32Array>>()
function styleFor(voice: string) {
  let style = styles.get(voice)
  if (!style) {
    style = readStyle(voice as NaturalVoice)
    styles.set(voice, style)
    style.catch(() => styles.delete(voice))
  }
  return style
}

const engine = start()
engine.catch((error) => {
  report('voice: did not start', describe(error))
  answer({ type: 'error', text: String(error) })
})

async function speak({ id, signs, voice, speed }: WorkerRequest) {
  const { ort, session, vocabulary } = await engine
  const style = await styleFor(voice)
  const began = performance.now()
  const ids = [...signs].flatMap((sign) => vocabulary[sign] ?? [])
  if (!ids.length || ids.length > MAX_SIGNS)
    throw new Error(`The text has ${ids.length} signs`)
  const at = ids.length * STYLE_SIZE
  const output = await session.run({
    // it begins and ends with silence, which is 0
    input_ids: new ort.Tensor(
      'int64',
      BigInt64Array.from([0, ...ids, 0], BigInt),
      [1, ids.length + 2],
    ),
    style: new ort.Tensor('float32', style.slice(at, at + STYLE_SIZE), [
      1,
      STYLE_SIZE,
    ]),
    speed: new ort.Tensor('float32', new Float32Array([speed]), [1]),
  })
  const samples = Object.values(output)[0]!.data as Float32Array
  // otherwise it would only be silent
  if (!samples.length || !samples.every(Number.isFinite))
    throw new Error('The model returned no valid sound')
  const sound = Int16Array.from(samples, (sample) =>
    Math.round(Math.max(-1, Math.min(1, sample)) * 32767),
  )
  report('voice: spoke', {
    signs,
    ms: Math.round(performance.now() - began),
    seconds: samples.length / 24_000,
  })
  answer({ type: 'sound', id, sound }, [sound.buffer])
}

self.onmessage = ({ data }: MessageEvent<WorkerRequest>) => {
  speak(data).catch((error) => {
    report('voice: failed', { signs: data.signs, error: describe(error) })
    answer({ type: 'error', id: data.id, text: String(error) })
  })
}
