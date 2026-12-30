import { listen } from './listen'
import type { RecognitionError } from './recognition-errors'
import type { Recording } from './recorder'
import {
  recognitionAttempt,
  type RecognitionAttemptResult,
} from './speech-recognition'

const MAX_MS = 6000

interface Handlers {
  onStart: () => void
  /** Null if nothing was understood. */
  onEnd: (attempt: RecognitionAttemptResult | null) => void
  onError: (error: RecognitionError) => void
}

/** Listens until something was understood. Call it directly in a tap. */
export const recognizeWord = (
  pinyinText: string,
  { onEnd, ...handlers }: Handlers,
): Recording =>
  listen('tones', MAX_MS, {
    ...handlers,
    onEnd: (heard) => {
      if (!heard) return onEnd(null)
      recognitionAttempt(pinyinText, heard).then(onEnd, () => onEnd(null))
    },
  })
