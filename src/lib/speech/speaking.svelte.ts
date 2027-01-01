import { toaster } from '@/components/Toaster.svelte'
import { canRecognize } from '@/stores/tones'
import { createDoubleTapGuard } from '../double-tap'
import { listen } from './listen'
import { describeRecognitionError, isUnavailable } from './recognition-errors'
import type { Recording } from './recorder'
import { stopReading } from './tts'

const MAX_MS = 8000

/**
 * One microphone button that writes down what the user says. Create it with its component, which has to call
 * `leave` at its end.
 */
export function createSpeaking({
  onHeard,
  onUnavailable,
}: {
  /** Null if nothing was understood. */
  onHeard: (transcript: string | null) => void | Promise<void>
  /** The browser refused speech recognition, and the user was told. */
  onUnavailable?: () => void
}) {
  let phase = $state<'idle' | 'starting' | 'recording' | 'judging'>('idle')
  let recording: Recording | null = null
  /** The browser may still answer afterwards. */
  let isGone = false
  const isDoubleTap = createDoubleTapGuard()

  async function judge(transcript: string | null) {
    if (isGone) return
    phase = 'judging'
    try {
      await onHeard(transcript)
    } finally {
      phase = 'idle'
    }
  }

  return {
    get phase() {
      return phase
    },
    /** Starts or stops. Call it directly in a tap. */
    toggle() {
      if (phase === 'recording') return recording?.stop()
      if (phase !== 'idle' || isDoubleTap()) return
      stopReading()
      phase = 'starting'
      recording = listen('listening', MAX_MS, {
        onStart: () => {
          if (!isGone) phase = 'recording'
        },
        onEnd: (heard) => void judge(heard?.transcript ?? null),
        onError: (error) => {
          if (isGone) return
          phase = 'idle'
          const isInstalled = matchMedia('(display-mode: standalone)').matches
          toaster.error({
            title: 'Cannot check what you say',
            description:
              describeRecognitionError(error, isInstalled) ?? 'Try again.',
          })
          if (!isUnavailable(error)) return
          canRecognize.value = false
          onUnavailable?.()
        },
      })
    },
    leave() {
      isGone = true
      recording?.cancel()
    },
  }
}
