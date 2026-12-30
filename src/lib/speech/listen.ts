import type { RecognitionError } from './recognition-errors'
import type { Recording } from './recorder'
import { startRecognition, stopRecognition } from './speech-recognition'

export interface Heard {
  transcript: string
  confidence: number
}

interface Handlers {
  onStart: () => void
  /** Null if nothing was understood. */
  onEnd: (heard: Heard | null) => void
  onError: (error: RecognitionError) => void
}

/** Listens until something was understood. Call it directly in a tap. */
export function listen(
  id: string,
  maxMs: number,
  handlers: Handlers,
): Recording {
  const stop = () => stopRecognition(id)
  let isOver = false
  let result: Heard | null = null
  const timer = setTimeout(stop, maxMs)

  /** The browser reports the end twice after an error. */
  function end(finish: () => void) {
    if (isOver) return
    isOver = true
    clearTimeout(timer)
    finish()
  }
  const fail = (error: RecognitionError) =>
    end(() =>
      error === 'no-speech' || error === 'aborted'
        ? handlers.onEnd(null)
        : handlers.onError(error),
    )

  try {
    startRecognition(
      id,
      (heard) => {
        result = heard
        stop()
      },
      () => end(() => handlers.onEnd(result)),
      () => {},
      handlers.onStart,
      fail,
    )
  } catch {
    // it is still busy with ending the last time
    fail('aborted')
  }
  return {
    stop,
    cancel: () => end(stop),
  }
}
