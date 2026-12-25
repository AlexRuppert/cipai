import { SAMPLE_RATE } from '@/lib/tones/pitch'
import type { MicrophoneError } from './microphone-errors'
import { createPauseDetector } from './pause'

const MAX_MS = 4000
const CHECK_MS = 50

interface Handlers {
  /** The microphone is on. */
  onStart: () => void
  /** From 0 to 1. */
  onLoudness: (loudness: number) => void
  onEnd: (samples: Float32Array) => void
  onError: (error: MicrophoneError) => void
}

export interface Recording {
  stop: () => void
  /** Without calling any handler. */
  cancel: () => void
}

/**
 * Records one word. It ends by itself after a pause. Call it directly in a tap. The microphone
 * is turned off each time: as long as it is on, iOS plays everything else quietly.
 */
export function startRecording(handlers: Handlers): Recording {
  let isOver = false
  let isCancelled = false
  let cleanUp = () => {}
  let stop = () => {
    isOver = true
  }

  async function record() {
    if (!navigator.mediaDevices || !window.MediaRecorder)
      return handlers.onError('unsupported')
    // before any await, or Safari keeps it silent
    const context = new AudioContext()
    let stream: MediaStream | undefined
    let timer: ReturnType<typeof setInterval> | undefined
    cleanUp = () => {
      clearInterval(timer)
      stream?.getTracks().forEach((track) => track.stop())
      if (context.state !== 'closed') void context.close()
    }
    stream = await navigator.mediaDevices.getUserMedia({
      // made for calls: they change the pitch or cut off quiet endings
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
    })
    // the user went on while the browser asked for permission
    if (isOver) {
      cleanUp()
      if (!isCancelled) handlers.onEnd(new Float32Array())
      return
    }

    const analyser = context.createAnalyser()
    context.createMediaStreamSource(stream).connect(analyser)
    const wave = new Float32Array(analyser.fftSize)
    const recorder = new MediaRecorder(stream)
    const chunks: Blob[] = []
    recorder.ondataavailable = ({ data }) => chunks.push(data)
    const ended = new Promise((resolve) => (recorder.onstop = resolve))
    recorder.onerror = () => stop()
    stop = () => {
      isOver = true
      if (recorder.state !== 'inactive') recorder.stop()
    }
    recorder.start()
    handlers.onStart()

    const start = performance.now()
    const hasStopped = createPauseDetector()
    timer = setInterval(() => {
      analyser.getFloatTimeDomainData(wave)
      const loudness = Math.sqrt(
        wave.reduce((sum, value) => sum + value ** 2, 0) / wave.length,
      )
      const now = performance.now()
      handlers.onLoudness(loudness)
      if (hasStopped(loudness, now) || now - start > MAX_MS) stop()
    }, CHECK_MS)

    await ended
    cleanUp()
    if (isCancelled) return
    const samples = await decode(new Blob(chunks, { type: recorder.mimeType }))
    if (!isCancelled) handlers.onEnd(samples)
  }

  record().catch((error: unknown) => {
    cleanUp()
    const name = nameOf(error)
    if (name === 'failed') console.warn('The recording failed', error)
    if (!isCancelled) handlers.onError(name)
  })
  return {
    stop: () => stop(),
    cancel: () => {
      isCancelled = true
      stop()
      cleanUp()
    },
  }
}

function nameOf(error: unknown): MicrophoneError {
  const name = error instanceof DOMException ? error.name : ''
  if (name === 'NotAllowedError') return 'refused'
  return name === 'NotFoundError' ? 'missing' : 'failed'
}

/** An offline context also converts to the sample rate. */
async function decode(recorded: Blob): Promise<Float32Array> {
  if (!recorded.size) return new Float32Array()
  const context = new OfflineAudioContext(1, 1, SAMPLE_RATE)
  const buffer = await context.decodeAudioData(await recorded.arrayBuffer())
  return buffer.getChannelData(0)
}

let playing: AudioContext | null = null

/** Call it in a tap. */
export function playSamples(samples: Float32Array) {
  stopPlaying()
  if (!samples.length) return
  const context = new AudioContext()
  playing = context
  const buffer = context.createBuffer(1, samples.length, SAMPLE_RATE)
  buffer.getChannelData(0).set(samples)
  const source = context.createBufferSource()
  source.buffer = buffer
  source.connect(context.destination)
  source.onended = () => {
    if (playing === context) stopPlaying()
  }
  source.start()
}

export function stopPlaying() {
  void playing?.close()
  playing = null
}
