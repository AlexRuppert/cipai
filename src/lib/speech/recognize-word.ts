import type { RecognitionError } from './recognition-errors'
import {
  recognitionAttempt,
  startRecognition,
  stopRecognition,
  type RecognitionAttemptResult,
} from './speech-recognition'
import type { Recording } from './recorder'

const MAX_MS = 6000
const ID = 'tones'
const stop = () => stopRecognition(ID)

interface Handlers {
  onStart: () => void
  /** Null if nothing was understood. */
  onEnd: (attempt: RecognitionAttemptResult | null) => void
  onError: (error: RecognitionError) => void
}

/** Listens until something was understood. Call it directly in a tap. */
export function recognizeWord(
  pinyinText: string,
  handlers: Handlers,
): Recording {
  let isOver = false
  let result: { transcript: string; confidence: number } | null = null
  const timer = setTimeout(stop, MAX_MS)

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
      ID,
      (heard) => {
        result = heard
        stop()
      },
      () =>
        end(() => {
          if (!result) return handlers.onEnd(null)
          recognitionAttempt(pinyinText, result).then(handlers.onEnd, () =>
            handlers.onEnd(null),
          )
        }),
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
