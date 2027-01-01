<!-- Which of two words was heard, which differ in one sound. Created anew for each question. -->
<script lang="ts">
  import { convertPinyinToToneMarks } from '@/lib/dictionary/pinyin'
  import { createDoubleTapGuard } from '@/lib/double-tap'
  import { findContrast, nameOfContrast } from '@/lib/listening/contrasts'
  import { digitKey, hotkey } from '@/lib/shortcuts'
  import {
    findToneSlips,
    judgeSound,
    type SoundVerdict,
    type ToneSlip,
  } from '@/lib/listening/judge-sound'
  import { createSpeaking } from '@/lib/speech/speaking.svelte'
  import { readingsOf } from '@/lib/speech/speech-recognition'
  import { readAloud } from '@/lib/speech/tts'
  import { isBeginner } from '@/lib/training/rounds'
  import type { ListeningDto } from '@/server/api/listening/listening.schema'
  import { isCheckingTones, listeningProgress } from '@/stores/listening'
  import { toReading } from '@/stores/listening-voice'
  import { canRecognize } from '@/stores/tones'
  import Mic from '@lucide/svelte/icons/mic'
  import Square from '@lucide/svelte/icons/square'
  import Volume2 from '@lucide/svelte/icons/volume-2'
  import AnswerBox from './AnswerBox.svelte'
  import AnswerOption from './AnswerOption.svelte'
  import Disclosure from './Disclosure.svelte'
  import HearAgain from './HearAgain.svelte'
  import ItemReason from './ItemReason.svelte'
  import MainButton from './MainButton.svelte'
  import SoundVerdictText from './SoundVerdictText.svelte'
  import TrainingStep from './TrainingStep.svelte'
  import VoiceHelp from './VoiceHelp.svelte'

  interface Props {
    pair: ListeningDto.Pair
    /** Which of the two is heard. */
    asked: 0 | 1
    /** For its voice. */
    draw: number
    reason: string
    nextLabel: string
    onAnswer: (isRight: boolean) => void
    onNext: () => void
  }
  let { pair, asked, draw, reason, nextLabel, onAnswer, onNext }: Props =
    $props()

  const right = $derived(pair.words[asked])
  const progress = listeningProgress.hear.sounds
  let chosen = $state<number | null>(null)
  const isRight = $derived(chosen === asked)
  /** The second tap on "Next" lands here when the next question appears. */
  const isDoubleTap = createDoubleTapGuard()

  /** What the user says after the answer, just for practice. */
  // svelte-ignore state_referenced_locally
  let saying = $state<0 | 1>(asked)
  let said = $state.raw<{
    transcript: string | null
    verdict: SoundVerdict
    slips: ToneSlip[]
  } | null>(null)
  const speaking = createSpeaking({
    onHeard: async (transcript) => {
      const heard = await readingsOf(transcript ?? '')
      said = {
        transcript,
        verdict: judgeSound(heard, pair, saying),
        slips: isCheckingTones.value
          ? findToneSlips(heard, pair.words[saying])
          : [],
      }
    },
  })
  $effect(() => speaking.leave)
  const isSpeaking = $derived(speaking.phase !== 'idle')

  function choose(index: 0 | 1) {
    // later, a tap plays the word, to go back and forth between them
    if (chosen !== null) {
      if (isSpeaking) return
      if (saying !== index) said = null
      saying = index
      return readAloud(toReading(pair.words[index], draw))
    }
    if (isDoubleTap()) return
    chosen = index
    onAnswer(index === asked)
  }
</script>

<TrainingStep label="Which word do you hear?">
  {#if chosen === null}
    <p class="pt-4 text-center opacity-80">Which word do you hear?</p>
    {#if isBeginner(progress.training)}
      <Disclosure class="text-sm">
        {#snippet summary()}Nothing to hear?{/snippet}
        <div class="pr-2 pb-2"><VoiceHelp /></div>
      </Disclosure>
    {/if}
  {:else}
    <AnswerBox {isRight} note={nameOfContrast(pair.contrast)}>
      <p>
        <span class="text-2xl" lang="zh">{right.charText}</span>
        {convertPinyinToToneMarks(right.pinyinText)}
      </p>
      <p class="line-clamp-2 text-sm opacity-80">
        {right.definitions.join(' / ')}
      </p>
      <p class="text-sm">{findContrast(pair.contrast)?.hint}</p>
      <p class="text-sm opacity-70">Tap the words below to compare them.</p>
      {#if canRecognize.value}
        <div class="min-h-11 text-sm" role="status">
          {#if isSpeaking}
            <p>
              {speaking.phase === 'recording' ? 'Say' : 'One moment, then say'}
              <span lang="zh">{pair.words[saying].charText}</span>
            </p>
          {:else if said}
            <SoundVerdictText {...said} {pair} asked={saying} />
          {:else}
            <p class="opacity-70">
              Or say <span lang="zh">{pair.words[saying].charText}</span> yourself
              with the microphone.
            </p>
          {/if}
        </div>
      {/if}
      <ItemReason item={pair.contrast} {reason} {progress} />
    </AnswerBox>
  {/if}
  {#snippet actions()}
    <div class="grid w-full max-w-sm grid-cols-2 gap-2">
      {#each pair.words as word, index (word.id)}
        <AnswerOption
          key={digitKey(index)}
          class="min-h-20 min-w-0 flex-col justify-center gap-0.5 px-2"
          state={chosen === null
            ? null
            : index === asked
              ? 'right'
              : index === chosen
                ? 'wrong'
                : null}
          onclick={() => choose(index as 0 | 1)}
        >
          <span class="text-xl">
            {convertPinyinToToneMarks(word.pinyinText)}
          </span>
          <span class="flex items-center gap-1.5 opacity-70">
            {#if chosen !== null}<Volume2 class="size-4" />{/if}
            <span lang="zh">{word.charText}</span>
          </span>
        </AnswerOption>
      {/each}
    </div>
    <HearAgain
      word={chosen === null ? right : pair.words[saying]}
      {draw}
      isMainKeyFree={chosen === null}
    >
      {#if chosen !== null && canRecognize.value}
        {const label = $derived(
          speaking.phase === 'recording' ? 'Stop' : 'Say it yourself',
        )}
        <button
          type="button"
          class={[
            'btn-icon animate-rise-in size-14 rounded-full transition-colors motion-reduce:transition-none',
            speaking.phase === 'recording'
              ? 'bg-error-600 text-white'
              : 'preset-tonal-primary',
          ]}
          aria-label={label}
          {...hotkey('M', label)}
          disabled={speaking.phase === 'starting' ||
            speaking.phase === 'judging'}
          onclick={speaking.toggle}
        >
          {#if speaking.phase === 'recording'}
            <Square class="size-5 fill-current" />
          {:else}
            <Mic class="size-6" />
          {/if}
        </button>
      {/if}
    </HearAgain>
    <MainButton isShown={chosen !== null} onclick={onNext}>
      {nextLabel}
    </MainButton>
  {/snippet}
</TrainingStep>
