<!-- One word to say, as often as the user wants. Created anew for each word. -->
<script lang="ts">
  import { toaster } from '@/components/Toaster.svelte'
  import { createDoubleTapGuard } from '@/lib/double-tap'
  import { MICROPHONE_ERRORS } from '@/lib/speech/microphone-errors'
  import {
    describeRecognitionError,
    isUnavailable,
    type RecognitionError,
  } from '@/lib/speech/recognition-errors'
  import { recognizeWord } from '@/lib/speech/recognize-word'
  import {
    playSamples,
    startRecording,
    stopPlaying,
    type Recording,
  } from '@/lib/speech/recorder'
  import { readAloud, stopReading } from '@/lib/speech/tts'
  import { shortcutKey } from '@/lib/shortcuts'
  import { isSettled } from '@/lib/tones/attempts'
  import { isRightTake, judgeRecording, type Take } from '@/lib/tones/takes'
  import { explainChange, heardTones } from '@/lib/tones/tones'
  import type { TonesDto } from '@/server/api/tones/tones.schema'
  import {
    canRecognize,
    saveToneSettings,
    toneMethod,
    toneSettings,
  } from '@/stores/tones'
  import { userSettings } from '@/stores/user-settings'
  import AudioLines from '@lucide/svelte/icons/audio-lines'
  import Volume2 from '@lucide/svelte/icons/volume-2'
  import RecordButton from './RecordButton.svelte'
  import TextDisplay from './TextDisplay.svelte'
  import ToneTake from './ToneTake.svelte'
  import TrainingStep from './TrainingStep.svelte'

  interface Props {
    word: TonesDto.Word
    /** Whether the device can say it. */
    hasVoice: boolean
    /** Why it is asked. */
    reason: string
    nextLabel: string
    /** Whether each clear attempt so far was right. */
    attempts: boolean[]
    onAttempt: (isRight: boolean) => void
    onNext: () => void
  }
  let {
    word,
    hasVoice,
    reason,
    nextLabel,
    attempts,
    onAttempt,
    onNext,
  }: Props = $props()

  const expected = $derived(heardTones(word) ?? [])
  const change = $derived(explainChange(word))

  let phase = $state<'idle' | 'starting' | 'recording' | 'judging'>('idle')
  let loudness = $state<number>(0)
  let take = $state.raw<Take | null>(null)
  let recording: Recording | null = null
  /** Set when the word is left, as the browser may still answer afterwards. */
  let isGone = false
  // the second tap on "Next" lands on the next word
  const isDoubleRecord = createDoubleTapGuard()
  const isDoubleNext = createDoubleTapGuard()

  const status = $derived(
    {
      idle: attempts.length || take ? 'Tap to try again' : 'Tap and say it',
      starting: 'One moment',
      recording: 'Speak now',
      judging: 'Checking',
    }[phase],
  )
  const countNote = $derived.by(() => {
    if (!attempts.length || attempts[0]) return null
    return isSettled(attempts)
      ? 'Further tries are only practice.'
      : 'The next try still counts.'
  })

  $effect(() => () => {
    isGone = true
    recording?.cancel()
    stopPlaying()
  })

  function finish(result: Take) {
    if (isGone) return
    phase = 'idle'
    loudness = 0
    take = result
    const isRight = isRightTake(result)
    if (isRight !== null) onAttempt(isRight)
  }

  function fail(title: string, description: string) {
    if (isGone) return
    phase = 'idle'
    toaster.error({ title, description })
  }

  function failRecognition(error: RecognitionError) {
    if (isGone) return
    if (isUnavailable(error)) {
      canRecognize.value = false
      fail(
        'Speech recognition is not available',
        'From now on, the pitch of your voice is checked. Try again.',
      )
    } else {
      const text = describeRecognitionError(error, false)
      fail('Cannot check the tones', text ?? 'Try again.')
    }
  }

  function record() {
    if (phase === 'recording') return recording?.stop()
    if (phase !== 'idle' || isDoubleRecord()) return
    stopReading()
    stopPlaying()
    phase = 'starting'
    const onStart = () => {
      if (!isGone) phase = 'recording'
    }
    recording =
      toneMethod() === 'recognition'
        ? recognizeWord(word.pinyinText, {
            onStart,
            onEnd: (attempt) => finish({ method: 'recognition', attempt }),
            onError: failRecognition,
          })
        : startRecording({
            onStart,
            onLoudness: (value) => (loudness = value),
            onEnd: judge,
            onError: (error) => fail('Cannot record', MICROPHONE_ERRORS[error]),
          })
  }

  function judge(samples: Float32Array) {
    phase = 'judging'
    const { judgment, range } = judgeRecording(
      samples,
      expected,
      toneSettings.value.range,
      userSettings.value.toneStrictness,
    )
    saveToneSettings({ range })
    finish({ method: 'pitch', judgment, samples })
  }

  function hear() {
    stopPlaying()
    readAloud(word.charText)
  }

  function hearMyself() {
    stopReading()
    if (take?.method === 'pitch') playSamples(take.samples)
  }

  function goOn() {
    if (!isDoubleNext()) onNext()
  }

  function handleKey(event: KeyboardEvent) {
    const key = shortcutKey(event)
    if (key !== ' ' && key !== 'Enter') return
    event.preventDefault()
    if (key === ' ') record()
    else if (phase === 'idle') goOn()
  }
</script>

<svelte:window onkeydown={handleKey} />

{#snippet sideButton(
  label: string,
  Icon: typeof Volume2,
  isShown: boolean,
  onclick: () => void,
)}
  <!-- hidden ones keep the large button in the middle -->
  <button
    type="button"
    class={[
      'btn-icon preset-tonal size-12 rounded-full',
      !isShown && 'invisible',
    ]}
    aria-label={label}
    title={label}
    disabled={phase !== 'idle'}
    {onclick}
  >
    <Icon class="size-6" />
  </button>
{/snippet}

<TrainingStep label="Say this word">
  <section class="grid justify-items-center gap-2 pt-2 text-center">
    <TextDisplay
      class="cursor-pointer justify-center text-4xl"
      charText={word.charText}
      pinyinText={word.pinyinText}
      characterViewOptions={{ showColor: true, showPinyin: true }}
    />
    <p class="line-clamp-2 text-sm opacity-80">
      {word.definitions.join(' / ')}
    </p>
    {#if change}
      <p class="text-sm">{change}</p>
    {/if}
  </section>
  {#if take && phase === 'idle'}
    {#key take}
      <ToneTake {take} {expected} />
    {/key}
    {#if countNote}
      <p class="text-center text-sm opacity-70">{countNote}</p>
    {/if}
  {/if}
  <p class="text-center text-xs opacity-60">Why this one: {reason}</p>
  {#snippet actions()}
    <p class="text-sm opacity-80" role="status">{status}</p>
    <div class="flex items-center justify-center gap-8">
      {@render sideButton('Hear it', Volume2, hasVoice, hear)}
      <RecordButton
        label={phase === 'recording' ? 'Stop' : take ? 'Try again' : 'Say it'}
        isRecording={phase === 'recording'}
        isDisabled={phase === 'starting' || phase === 'judging'}
        {loudness}
        onclick={record}
      />
      {@render sideButton(
        'Hear yourself',
        AudioLines,
        take?.method === 'pitch' && take.samples.length > 0,
        hearMyself,
      )}
    </div>
    <button
      type="button"
      class={[
        'btn h-14 w-full max-w-sm rounded-full text-base',
        attempts.length ? 'preset-filled-primary-500' : 'preset-tonal',
      ]}
      onclick={goOn}
    >
      {attempts.length ? nextLabel : 'Skip'}
    </button>
  {/snippet}
</TrainingStep>
