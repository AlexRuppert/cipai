<script lang="ts">
  import { stopReading } from '@/lib/speech/tts'
  import { toaster } from '@/components/Toaster.svelte'
  import {
    describeRecognitionError,
    type RecognitionError,
  } from '@/lib/speech/recognition-errors'
  import {
    recognitionAttempt,
    startRecognition,
    stopRecognition,
    type RecognitionAttemptResult,
  } from '@/lib/speech/speech-recognition'
  import type { CustomElement } from '@/lib/svelte.svelte'
  import CardIcon from './CardIcon.svelte'

  interface Props extends CustomElement {
    pinyinText: string
    onAttempt?: (result: RecognitionAttemptResult) => void
    onStop?: () => void
  }
  let {
    pinyinText = 'xiǎoxióngmāo',
    onAttempt,
    onStop,
    class: className,
    ...rest
  }: Props = $props()

  async function onRecognize(result: {
    transcript: string
    confidence: number
  }) {
    const attempt = await recognitionAttempt(pinyinText, result)
    if (!attempt.isFullMatch) {
      isShaking = true
    } else {
      isSuccess = true

      stop()
    }
    onAttempt?.(attempt)
  }
  function onRecognitionEnd() {
    isRecognizing = false
    isListening = false
    onStop?.()
  }
  function onExclusiveStop() {
    isRecognizing = false
    isListening = false
    onStop?.()
  }
  function onAudioStart() {
    isListening = true
  }

  function onError(error: RecognitionError) {
    const isInstalled = window.matchMedia('(display-mode: standalone)').matches
    const description = describeRecognitionError(error, isInstalled)
    if (description) {
      toaster.error({ title: 'Cannot check pronunciation', description })
    }
  }

  function stop() {
    stopRecognition(selfId)
    isRecognizing = false
    isListening = false
    onStop?.()
  }

  const selfId = $props.id()
  let isRecognizing = $state(false)
  let isListening = $state(false)
  let isShaking = $state(false)
  let isSuccess = $state(false)

  // for another word, or when the card is gone
  $effect(() => {
    pinyinText
    return stop
  })

  function toggleRecognition() {
    if (!isRecognizing) {
      // the microphone stays off while something is read
      stopReading()
      isRecognizing = startRecognition(
        selfId,
        onRecognize,
        onRecognitionEnd,
        onExclusiveStop,
        onAudioStart,
        onError,
      )
    } else {
      stop()
    }
  }
</script>

<button
  type="button"
  class={[
    'btn btn-icon relative min-h-11 min-w-11 transition-transform',
    isSuccess && 'text-green-400 ping scale-125',
    isShaking && 'shake',
    isRecognizing && '  text-orange-400',
    className,
  ]}
  aria-label="Check my pronunciation"
  aria-pressed={isRecognizing}
  {...rest}
  onclick={toggleRecognition}
  onanimationend={() => {
    isShaking = false
    isSuccess = false
  }}
>
  <CardIcon name="mic" class="size-5" />
  {#if isRecognizing}
    <div
      class={[
        'transition-opacity',
        isListening ? 'opacity-100' : 'opacity-0',
        'size-4 border-t border-l rounded-full animate-spin motion-reduce:animate-none motion-reduce:border p-3 absolute',
      ]}
    ></div>
  {/if}
</button>

<style>
  .shake {
    animation: shake 0.82s cubic-bezier(0.36, 0.07, 0.19, 0.97) both;
    transform: translate3d(0, 0, 0);
    backface-visibility: hidden;
    perspective: 1000px;
  }

  .ping {
    animation: ping 0.2s cubic-bezier(0, 0, 0.2, 1) backwards;
  }
  /* Nothing moves, but the end of the animation still resets the button. */
  @media (prefers-reduced-motion: reduce) {
    .shake,
    .ping {
      animation-name: still;
      transform: none;
      scale: none;
    }
  }
  @keyframes still {
    to {
      opacity: 1;
    }
  }
  @keyframes shake {
    10%,
    90% {
      transform: translate3d(-0.5px, 0, 0);
    }
    20%,
    80% {
      transform: translate3d(0.5px, 0, 0);
    }
    30%,
    50%,
    70% {
      transform: translate3d(-1.5px, 0, 0);
    }
    40%,
    60% {
      transform: translate3d(1.5px, 0, 0);
    }
  }
</style>
