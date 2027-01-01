<!-- A word or a number to say, as often as the user wants. Created anew for each question. -->
<script lang="ts">
  import { convertPinyinToToneMarks } from '@/lib/dictionary/pinyin'
  import { createDoubleTapGuard } from '@/lib/double-tap'
  import {
    compareNumber,
    describeMistakes,
    type DigitColumn,
  } from '@/lib/listening/compare-number'
  import { findContrast, nameOfContrast } from '@/lib/listening/contrasts'
  import {
    findToneSlips,
    judgeSound,
    type SoundVerdict,
    type ToneSlip,
  } from '@/lib/listening/judge-sound'
  import { isRightNumber, KIND_NAMES } from '@/lib/listening/numbers'
  import { readSpokenNumber } from '@/lib/listening/read-spoken-number'
  import type { Question } from '@/lib/listening/round'
  import { SLOW_RATE } from '@/lib/reader/playback'
  import { hotkey } from '@/lib/shortcuts'
  import { createSpeaking } from '@/lib/speech/speaking.svelte'
  import { readingsOf } from '@/lib/speech/speech-recognition'
  import { readAloud } from '@/lib/speech/tts'
  import { isSettled, promptFor } from '@/lib/tones/attempts'
  import { isCheckingTones } from '@/stores/listening'
  import { toReading } from '@/stores/listening-voice'
  import Turtle from '@lucide/svelte/icons/turtle'
  import Volume2 from '@lucide/svelte/icons/volume-2'
  import MainButton from './MainButton.svelte'
  import NumberComparison from './NumberComparison.svelte'
  import RecordButton from './RecordButton.svelte'
  import SoundVerdictText from './SoundVerdictText.svelte'
  import TextDisplay from './TextDisplay.svelte'
  import TrainingStep from './TrainingStep.svelte'

  interface Props {
    question: Question
    /** Whether the device can say it. */
    hasVoice: boolean
    /** Why it is asked. */
    reason: string
    nextLabel: string
    /** Whether each clear attempt so far was right. */
    attempts: boolean[]
    onAttempt: (isRight: boolean) => void
    onUnavailable: () => void
    onNext: () => void
  }
  let {
    question,
    hasVoice,
    reason,
    nextLabel,
    attempts,
    onAttempt,
    onUnavailable,
    onNext,
  }: Props = $props()

  /** What came out of saying it once. */
  type Take =
    | {
        kind: 'sound'
        transcript: string | null
        verdict: SoundVerdict
        slips: ToneSlip[]
      }
    /** Without columns if it was no number. */
    | {
        kind: 'number'
        transcript: string | null
        isRight: boolean
        columns?: DigitColumn[]
      }

  const word = $derived(
    question.kind === 'sound'
      ? question.pair.words[question.asked]
      : question.number,
  )
  let take = $state.raw<Take | null>(null)
  const isDoubleNext = createDoubleTapGuard()

  // svelte-ignore state_referenced_locally
  const speaking = createSpeaking({
    onUnavailable,
    onHeard: async (transcript) => {
      if (question.kind === 'sound') {
        const { pair, asked } = question
        const heard = await readingsOf(transcript ?? '')
        const verdict = judgeSound(heard, pair, asked)
        const slips = isCheckingTones.value
          ? findToneSlips(heard, pair.words[asked])
          : []
        take = { kind: 'sound', transcript, verdict, slips }
        // the answer is about the sounds; tones have progress of their own
        if (transcript) onAttempt(verdict === 'right')
        return
      }
      const { number } = question
      const typed = readSpokenNumber(transcript ?? '', number.kind)
      const isRight = !!typed && isRightNumber(typed, number)
      const columns = typed ? compareNumber(typed, number) : undefined
      take = { kind: 'number', transcript, isRight, columns }
      if (typed) onAttempt(isRight)
    },
  })
  $effect(() => speaking.leave)

  const phase = $derived(speaking.phase)
  const status = $derived(
    {
      idle: promptFor(attempts, !!take),
      starting: 'One moment',
      recording: 'Speak now',
      judging: 'Checking',
    }[phase],
  )
  /** Then going on is the main thing to do, before that it is speaking. */
  const isDone = $derived(isSettled(attempts))
  /** Hearing a number before would give away the answer. */
  const canHear = $derived(
    hasVoice && (question.kind === 'sound' || attempts.length > 0),
  )
</script>

{#snippet hearButton(
  label: string,
  Icon: typeof Volume2,
  key: string,
  rate?: number,
)}
  <!-- hidden ones keep the large button in the middle -->
  <button
    type="button"
    class={[
      'btn-icon preset-tonal size-14 rounded-full',
      !canHear && 'invisible',
    ]}
    aria-label={label}
    {...hotkey(key, label)}
    disabled={phase !== 'idle'}
    onclick={() => readAloud(toReading(word, question.draw, rate))}
  >
    <Icon class="size-6" />
  </button>
{/snippet}

<TrainingStep
  label={question.kind === 'sound' ? 'Say this word' : 'Say this number'}
>
  <section class="grid justify-items-center gap-2 pt-2 text-center">
    {#if question.kind === 'sound'}
      {const { pair, asked } = $derived(question)}
      <TextDisplay
        class="cursor-pointer justify-center text-4xl"
        charText={word.charText}
        pinyinText={word.pinyinText}
        characterViewOptions={{ showColor: true, showPinyin: true }}
      />
      <p class="line-clamp-2 text-sm opacity-80">
        {pair.words[asked].definitions.join(' / ')}
      </p>
      <p class="text-sm">
        {nameOfContrast(pair.contrast)}: not
        <span lang="zh">{pair.words[asked ? 0 : 1].charText}</span>
        {convertPinyinToToneMarks(pair.words[asked ? 0 : 1].pinyinText)}
      </p>
    {:else}
      <p class="text-sm opacity-70">{KIND_NAMES[question.number.kind].name}</p>
      <p class="text-4xl tabular-nums">{question.number.shown}</p>
      {#if attempts.length}
        <div class="animate-rise-in grid justify-items-center gap-2">
          <TextDisplay
            class="cursor-pointer justify-center text-2xl"
            charText={word.charText}
            pinyinText={word.pinyinText}
            characterViewOptions={{ showColor: true, showPinyin: true }}
          />
          {#if question.number.hint}
            <p class="text-sm">{question.number.hint}</p>
          {/if}
        </div>
      {/if}
    {/if}
  </section>
  {#if take && phase === 'idle'}
    {#key take}
      <section
        class="animate-rise-in grid gap-2 rounded-lg bg-surface-500/10 p-4"
        role="status"
      >
        {#if take.kind === 'sound'}
          <SoundVerdictText
            {...take}
            {...question.kind === 'sound'
              ? { pair: question.pair, asked: question.asked }
              : ({} as never)}
          />
          {#if take.transcript && take.verdict !== 'right' && question.kind === 'sound'}
            <p class="text-sm">{findContrast(question.pair.contrast)?.hint}</p>
          {/if}
        {:else if !take.columns}
          <p>
            {#if take.transcript}
              Understood <span lang="zh">{take.transcript}</span>, which is no
              such number. This does not count.
            {:else}
              Nothing was understood. Say it a little louder.
            {/if}
          </p>
        {:else if take.isRight}
          <p class="text-success-300">
            Right, understood <span lang="zh">{take.transcript}</span>
          </p>
        {:else}
          <p class="text-error-300">{describeMistakes(take.columns)}</p>
          <NumberComparison columns={take.columns} label="Understood" />
        {/if}
      </section>
    {/key}
  {:else if !take}
    <p class="text-center text-sm text-surface-300">Why this one: {reason}</p>
  {/if}
  {#snippet actions()}
    <p class="text-sm opacity-80" role="status">{status}</p>
    <div class="flex items-center justify-center gap-6">
      {@render hearButton('Hear it slowly', Turtle, 'L', SLOW_RATE)}
      <RecordButton
        label={phase === 'recording' ? 'Stop' : take ? 'Try again' : 'Say it'}
        isRecording={phase === 'recording'}
        isDisabled={phase === 'starting' || phase === 'judging'}
        isSecond={isDone}
        loudness={0}
        onclick={speaking.toggle}
      />
      {@render hearButton('Hear it', Volume2, 'P')}
    </div>
    <MainButton
      isSecond={!isDone}
      keys={phase === 'idle' ? hotkey('Enter') : {}}
      onclick={() => {
        if (!isDoubleNext()) onNext()
      }}
    >
      {attempts.length ? nextLabel : 'Skip'}
    </MainButton>
  {/snippet}
</TrainingStep>
